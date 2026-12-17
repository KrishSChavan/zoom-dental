import "server-only";
import { randomBytes } from "node:crypto";
import { and, eq, gt, inArray, lt, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { demoAvailability, demoBlocks, demoBookingProducts, demoBookings, products } from "@/db/schema";
import { getContent } from "./content";
import { pgCode, UserError } from "./result";
import { addDays, type Day, miamiDay, miamiToDate, weekdayOf } from "./time";

const LIVE = ["requested", "confirmed"] as const;
export type DemoStatus = (typeof demoBookings.$inferSelect)["status"];
export type Slot = { startsAt: string; endsAt: string };
export type OpenDay = { day: Day; slots: Slot[] };

/**
 * Open times, grouped by Miami day. Days with nothing open are left out.
 * `forAdmin` ignores the notice period; `exceptId` frees up a booking being moved.
 */
export async function getOpenDays(opts: { forAdmin?: boolean; exceptId?: number; now?: Date } = {}): Promise<OpenDay[]> {
  const now = opts.now ?? new Date();
  const { demoSettings: s } = await getContent();
  const weekly = await db.select().from(demoAvailability);
  const blocked = new Set((await db.select({ day: demoBlocks.day }).from(demoBlocks)).map((b) => b.day));
  const today = miamiDay(now);
  const earliest = now.getTime() + (opts.forAdmin ? 0 : s.noticeHours * 3_600_000);
  const taken = await db.select({ a: demoBookings.startsAt, b: demoBookings.endsAt }).from(demoBookings).where(and(
    inArray(demoBookings.status, [...LIVE]), gt(demoBookings.endsAt, now),
    lt(demoBookings.startsAt, miamiToDate(addDays(today, s.daysAhead + 1), 0)),
    opts.exceptId ? ne(demoBookings.id, opts.exceptId) : undefined,
  ));

  const out: OpenDay[] = [];
  for (let i = 0; i <= s.daysAhead; i++) {
    const day = addDays(today, i);
    if (blocked.has(day)) continue;
    const slots: Slot[] = [];
    for (const w of weekly.filter((w) => w.weekday === weekdayOf(day)).sort((a, b) => a.startMinute - b.startMinute)) {
      for (let m = w.startMinute; m + s.slotMinutes <= w.endMinute; m += s.slotMinutes) {
        const a = miamiToDate(day, m);
        const b = new Date(a.getTime() + s.slotMinutes * 60_000);
        if (a.getTime() >= earliest && !taken.some((t) => t.a < b && t.b > a)) {
          slots.push({ startsAt: a.toISOString(), endsAt: b.toISOString() });
        }
      }
    }
    if (slots.length) out.push({ day, slots });
  }
  return out;
}

async function requireOpenSlot(startsAt: string, opts: Parameters<typeof getOpenDays>[0]) {
  const t = new Date(startsAt).getTime();
  const slot = (await getOpenDays(opts)).flatMap((d) => d.slots).find((x) => new Date(x.startsAt).getTime() === t);
  if (!slot) throw new UserError(TAKEN);
  return { startsAt: new Date(slot.startsAt), endsAt: new Date(slot.endsAt) };
}
const TAKEN = "That time is no longer open. Choose another one.";

/** The database has the final say on overlaps; this turns its refusal into a readable message. */
async function guardOverlap<T>(work: () => Promise<T>) {
  try {
    return await work();
  } catch (e) {
    if (pgCode(e) === "23P01") throw new UserError(TAKEN);
    throw e;
  }
}

const text = (label: string, max = 120) =>
  z.string({ error: `Enter ${label}.` }).trim().min(1, `Enter ${label}.`).max(max, "That is too long.");

export const bookingInput = z.object({
  productIds: z.array(z.coerce.number().int()).min(1, "Choose at least one machine.").max(5, "Choose up to five machines."),
  startsAt: z.iso.datetime({ error: "Choose a time." }),
  name: text("your name"),
  practice: text("your practice or lab name"),
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(200),
  phone: z.string().trim().max(30).refine((v) => v.replace(/\D/g, "").length >= 10, "Enter a phone number with area code."),
  line1: text("a street address"),
  line2: z.string().trim().max(120).optional(),
  city: text("a city"),
  state: text("a state", 30),
  zip: z.string().trim().regex(/^\d{5}(-\d{4})?$/, "Enter a 5-digit ZIP code."),
  customerNote: z.string().trim().max(1000, "Keep notes under 1,000 characters.").default(""),
});
export type BookingInput = z.input<typeof bookingInput>;

export async function createBooking(raw: z.output<typeof bookingInput>, now?: Date) {
  const productIds = [...new Set(raw.productIds)];
  const valid = await db.select({ id: products.id }).from(products)
    .where(and(inArray(products.id, productIds), eq(products.type, "equipment"), eq(products.visible, true)));
  if (valid.length !== productIds.length) throw new UserError("One of those machines is no longer listed. Choose again.");
  const slot = await requireOpenSlot(raw.startsAt, { now });
  const publicId = randomBytes(16).toString("base64url");
  const { line1, line2, city, state, zip, name, practice, email, phone, customerNote } = raw;

  await guardOverlap(() => db.transaction(async (tx) => {
    const [b] = await tx.insert(demoBookings).values({
      publicId, ...slot, name, practice, email, phone, customerNote,
      address: { line1, line2: line2 || undefined, city, state, zip },
    }).returning({ id: demoBookings.id });
    await tx.insert(demoBookingProducts).values(productIds.map((productId) => ({ bookingId: b.id, productId })));
  }));
  return publicId;
}

/** Which status can follow which. Going back a step is allowed so a wrong click can be undone. */
export const NEXT_STATUS: Record<DemoStatus, DemoStatus[]> = {
  requested: ["confirmed", "cancelled"],
  confirmed: ["completed", "cancelled", "requested"],
  completed: ["confirmed"],
  cancelled: ["requested", "confirmed"],
};

export async function setBookingStatus(id: number, status: DemoStatus) {
  await guardOverlap(() => db.transaction(async (tx) => {
    const [b] = await tx.select({ status: demoBookings.status }).from(demoBookings).where(eq(demoBookings.id, id)).for("update");
    if (!b) throw new UserError("That booking no longer exists.");
    if (b.status === status) return;
    if (!NEXT_STATUS[b.status]?.includes(status)) throw new UserError(`A ${b.status} demo cannot be changed to ${status}.`);
    await tx.update(demoBookings).set({ status }).where(eq(demoBookings.id, id));
  }));
}

/** Returns the old time, so Undo can put it back exactly. */
export async function rescheduleBooking(id: number, startsAt: string) {
  const b = await movable(id);
  const slot = await requireOpenSlot(startsAt, { forAdmin: true, exceptId: id });
  await guardOverlap(() => db.update(demoBookings).set(slot).where(eq(demoBookings.id, id)));
  return { startsAt: b.startsAt.toISOString(), endsAt: b.endsAt.toISOString() };
}

/** Undo for a move: the old time and length, even if the hours or demo length changed since. */
export async function restoreBookingTime(id: number, startsAt: Date, endsAt: Date) {
  await movable(id);
  if (!(endsAt > startsAt)) throw new UserError("That time is not valid.");
  await guardOverlap(() => db.update(demoBookings).set({ startsAt, endsAt }).where(eq(demoBookings.id, id)));
}

async function movable(id: number) {
  const [b] = await db.select().from(demoBookings).where(eq(demoBookings.id, id));
  if (!b) throw new UserError("That booking no longer exists.");
  if (b.status === "completed" || b.status === "cancelled") throw new UserError("Only upcoming demos can be moved.");
  return b;
}
