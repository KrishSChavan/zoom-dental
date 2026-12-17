import { randomBytes } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { and, eq, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, describe, expect, it, vi } from "vitest";
import * as s from "@/db/schema";

const login = randomBytes(12).toString("hex");
const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (k: string) => (jar.has(k) ? { value: jar.get(k) } : undefined),
    set: (k: string, v: string) => void jar.set(k, v),
    delete: (k: string) => void jar.delete(k),
  }),
}));
vi.mock("@/db", async () => ({ db: drizzle(new PGlite(), { casing: "snake_case" }) }));

const { db } = await import("@/db");
const { seed } = await import("@/db/seed");
const cart = await import("@/lib/cart");
const inv = await import("@/lib/inventory");
const bookings = await import("@/lib/bookings");
const orders = await import("@/lib/orders");
const auth = await import("@/lib/auth");
const catalog = await import("@/lib/catalog");

const variant = async (sku: string) => (await db.select().from(s.variants).where(eq(s.variants.sku, sku)))[0];

beforeAll(async () => {
  await migrate(db as never, { migrationsFolder: "drizzle" });
  await seed(db as unknown as NodePgDatabase<typeof s>, { email: "owner@example.test", password: login });
});

describe("cart", () => {
  it("adds up totals and merges repeat adds", async () => {
    const { id } = await cart.createCart();
    const paste = await variant("FN-P");
    const bur = await variant("BR-W");
    await cart.addToCart(id, paste.id, 2);
    await cart.addToCart(id, paste.id, 1);
    await cart.addToCart(id, bur.id, 1);
    const c = await cart.getCart(id);
    expect(c).toMatchObject({ count: 4, subtotalCents: 3 * 5400 + 6400, hasProblem: false });
    await cart.setCartQuantity(id, paste.id, 0);
    expect((await cart.getCart(id))!.lines).toHaveLength(1);
  });

  it("will not go over stock, and flags lines when stock drops later", async () => {
    const { id } = await cart.createCart();
    const kit = await variant("FN-K"); // 5 in stock
    await cart.addToCart(id, kit.id, 4);
    await expect(cart.addToCart(id, kit.id, 2)).rejects.toThrow("Only 5 in stock");
    await inv.setStock({ variantId: kit.id, stock: 2, reason: "count" });
    expect((await cart.getCart(id))!.lines[0].problem).toContain("Only 2 left");
    await cart.setCartQuantity(id, kit.id, 3).catch(() => {});
    expect((await cart.getCart(id))!.lines[0].quantity).toBe(3); // lowering is always allowed
    await inv.setStock({ variantId: kit.id, stock: 5, reason: "count" });
  });

  it("refuses equipment unless it is switched on, and bad quantities", async () => {
    const { id } = await cart.createCart();
    await expect(cart.addToCart(id, (await variant("EQ-M4")).id, 1)).rejects.toThrow("not sold online");
    await cart.addToCart(id, (await variant("EQ-P2")).id, 1);
    for (const q of [0, -1, 1.5, 1000, NaN]) expect(() => cart.addToCart(id, 1, q)).toThrow("Enter a quantity");
  });
});

describe("cart, after an item stops being sold", () => {
  it("hides its price from shoppers, and admin undo can still put it back", async () => {
    const { id } = await cart.createCart();
    const d3 = await variant("EQ-P2");
    await cart.addToCart(id, d3.id, 1);
    await db.update(s.products).set({ buyOnline: false, showPrice: false }).where(eq(s.products.id, d3.productId));
    const shopper = (await cart.getCart(id))!;
    expect(shopper.lines[0]).toMatchObject({ unitCents: null, lineCents: null, problem: expect.stringContaining("No longer sold") });
    expect(shopper.subtotalCents).toBe(0);
    expect((await cart.getCart(id, { forAdmin: true }))!.lines[0].unitCents).toBe(740000);
    await cart.setCartQuantity(id, d3.id, 0);
    await expect(cart.setCartQuantity(id, d3.id, 1)).rejects.toThrow("not sold online");
    await cart.restoreCartQuantity(id, d3.id, 1);
    expect((await cart.getCart(id))!.lines).toHaveLength(1);
    await db.update(s.products).set({ buyOnline: true, showPrice: true }).where(eq(s.products.id, d3.productId));
  });
});

describe("catalog", () => {
  it("never exposes a hidden price", async () => {
    const m4 = await catalog.getProduct("equipment", "corvane-m4-chairside");
    expect(m4).toMatchObject({ priceFrom: null, canBuy: false });
    expect(JSON.stringify(m4)).not.toContain("3200000");
    expect((await catalog.getProduct("equipment", "northline-p2"))!.priceFrom).toBe(740000);
  });
});

describe("inventory", () => {
  it("logs every change and never goes below zero", async () => {
    const v = await variant("RS-G");
    await inv.adjustStock({ variantId: v.id, delta: 5, reason: "received" });
    await expect(inv.adjustStock({ variantId: v.id, delta: -50, reason: "damaged" })).rejects.toThrow("only 13");
    const log = await db.select().from(s.inventoryMovements).where(eq(s.inventoryMovements.variantId, v.id));
    expect(log.map((m) => m.delta)).toEqual([8, 5]);
    expect(log.at(-1)!.stockAfter).toBe((await variant("RS-G")).stock);
  });

  it("matches the log to the count for every item", async () => {
    const rows = await db.select({ stock: s.variants.stock, sum: sql<number>`coalesce(sum(${s.inventoryMovements.delta}), 0)::int` })
      .from(s.variants).leftJoin(s.inventoryMovements, eq(s.inventoryMovements.variantId, s.variants.id)).groupBy(s.variants.id);
    for (const r of rows) expect(r.sum).toBe(r.stock);
  });
});

describe("demo booking", () => {
  const form = (startsAt: string, productIds: number[]) => bookings.bookingInput.parse({
    productIds, startsAt, name: "Test", practice: "Test", email: "t@example.com", phone: "305 555 0100", line1: "1 A St", city: "Miami", state: "FL", zip: "33130",
  });
  const machine = async () => (await variant("EQ-M4")).productId;

  it("books a time once, frees it on cancel, and refuses the undo if it was retaken", async () => {
    const slot = (await bookings.getOpenDays())[0].slots[0].startsAt;
    const id = await machine();
    const first = await bookings.createBooking(form(slot, [id]));
    const open = async () => (await bookings.getOpenDays()).flatMap((d) => d.slots).some((x) => x.startsAt === slot);
    expect(await open()).toBe(false);
    await expect(bookings.createBooking(form(slot, [id]))).rejects.toThrow("no longer open");

    const [b] = await db.select().from(s.demoBookings).where(eq(s.demoBookings.publicId, first));
    await bookings.setBookingStatus(b.id, "cancelled");
    expect(await open()).toBe(true);
    await bookings.createBooking(form(slot, [id]));
    await expect(bookings.setBookingStatus(b.id, "requested")).rejects.toThrow("no longer open");
  });

  it("is protected by the database itself against overlaps", async () => {
    const [b] = await db.select().from(s.demoBookings).where(eq(s.demoBookings.status, "confirmed"));
    const copy = { ...b, id: undefined };
    const clash = { ...copy, publicId: "x", startsAt: new Date(b.startsAt.getTime() + 60_000) };
    await expect(db.insert(s.demoBookings).values(clash)).rejects.toThrow();
  });

  it("undoes a move exactly, even after the demo length changed", async () => {
    const [b] = await db.select().from(s.demoBookings).where(eq(s.demoBookings.status, "requested")).limit(1);
    const target = (await bookings.getOpenDays({ forAdmin: true }))[4].slots[0].startsAt;
    const before = await bookings.rescheduleBooking(b.id, target);
    expect(before).toEqual({ startsAt: b.startsAt.toISOString(), endsAt: b.endsAt.toISOString() });
    await bookings.restoreBookingTime(b.id, new Date(before.startsAt), new Date(before.endsAt));
    const [after] = await db.select().from(s.demoBookings).where(eq(s.demoBookings.id, b.id));
    expect([after.startsAt, after.endsAt]).toEqual([b.startsAt, b.endsAt]);
  });

  it("refuses consumables, blocked days and times off the schedule", async () => {
    const day = (await bookings.getOpenDays())[2];
    await expect(bookings.createBooking(form(day.slots[0].startsAt, [(await variant("FN-P")).productId]))).rejects.toThrow("no longer listed");
    const odd = new Date(new Date(day.slots[0].startsAt).getTime() + 60_000).toISOString();
    await expect(bookings.createBooking(form(odd, [await machine()]))).rejects.toThrow("no longer open");
    await db.insert(s.demoBlocks).values({ day: day.day });
    expect((await bookings.getOpenDays()).some((d) => d.day === day.day)).toBe(false);
  });
});

describe("time", () => {
  it("keeps Miami hours across both clock changes", async () => {
    const { miamiToDate, formatTime } = await import("@/lib/time");
    expect(miamiToDate("2027-01-15", 540).toISOString()).toBe("2027-01-15T14:00:00.000Z");
    expect(miamiToDate("2027-07-15", 540).toISOString()).toBe("2027-07-15T13:00:00.000Z");
    for (const day of ["2027-03-14", "2027-11-07"]) expect(formatTime(miamiToDate(day, 540))).toBe("9:00 AM");
  });
});

describe("orders", () => {
  it("records part and full wires, and refuses too much", async () => {
    const [o] = await db.select().from(s.orders).where(eq(s.orders.number, "ZD-1003"));
    const wire = (amountCents: number) => orders.markWireReceived({ orderId: o.id, amountCents, reference: "REF", adminUserId: 1 });
    const status = async () => (await db.select().from(s.orders).where(eq(s.orders.id, o.id)))[0].paymentStatus;
    await wire(100000);
    expect(await status()).toBe("partially_paid");
    await expect(wire(o.totalCents)).rejects.toThrow("still due");
    await wire(o.totalCents - 100000);
    expect(await status()).toBe("paid");
    await expect(wire(1)).rejects.toThrow("already paid");

    const find = async () => (await db.select().from(s.orders).where(eq(s.orders.id, o.id)))[0];
    await orders.setFulfillmentStatus(o.id, "picked_up");
    expect((await find()).status).toBe("completed");
    const last = (await db.select().from(s.payments).where(and(eq(s.payments.orderId, o.id), eq(s.payments.status, "paid")))).at(-1)!;
    await orders.undoWire(o.id, last.id);
    expect(await find()).toMatchObject({ status: "open", paymentStatus: "partially_paid" });
    await expect(orders.undoWire(o.id, last.id)).rejects.toThrow("taken back");
    await expect(orders.setFulfillmentStatus(o.id, "shipped")).rejects.toThrow("does not apply");
  });
});

describe("admin access", () => {
  it("refuses changes when signed out, and allows them when signed in", async () => {
    const work = vi.fn(async () => {});
    expect(await auth.adminAction(work)).toMatchObject({ ok: false });
    expect(work).not.toHaveBeenCalled();
    expect(await auth.signIn("owner@example.test", "wrong")).toMatchObject({ ok: false });
    expect(await auth.signIn("OWNER@example.test ", login)).toEqual({ ok: true });
    expect(await auth.adminAction(work)).toMatchObject({ ok: true });
    await auth.signOut();
    expect(await auth.adminAction(work)).toMatchObject({ ok: false });
  });

  it("ignores expired sessions and locks after repeated misses", async () => {
    await auth.signIn("owner@example.test", login);
    await db.update(s.adminSessions).set({ expiresAt: new Date(0) }).where(and(sql`true`));
    expect(await auth.getAdmin()).toBeNull();
    for (let i = 0; i < 8; i++) await auth.signIn("locked@example.test", "no");
    expect(await auth.signIn("locked@example.test", "no")).toMatchObject({ error: expect.stringContaining("Too many") });
  });

  it("does not let a stranger's guessing lock out a browser that signed in before", async () => {
    await auth.signIn("owner@example.test", login); // this browser is now known
    await auth.signOut();
    const known = jar.get("zd_device")!;
    jar.delete("zd_device"); // a stranger has no such cookie
    for (let i = 0; i < 9; i++) await auth.signIn("owner@example.test", "guess");
    expect(await auth.signIn("owner@example.test", login)).toMatchObject({ error: expect.stringContaining("Too many") });
    jar.set("zd_device", known);
    expect(await auth.signIn("owner@example.test", login)).toEqual({ ok: true });
  });
});
