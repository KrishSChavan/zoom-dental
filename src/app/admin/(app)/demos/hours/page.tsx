import { and, asc, gte, inArray } from "drizzle-orm";
import type { Metadata } from "next";
import { BlockedDays, DemoSettingsForm, WeekForm } from "@/components/admin/demo-hours";
import { PageHead, Panel } from "@/components/admin/parts";
import { db } from "@/db";
import { demoAvailability, demoBlocks, demoBookings } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { getContent } from "@/lib/content";
import { miamiDay, miamiToDate } from "@/lib/time";
import type { Range } from "./rules";

export const metadata: Metadata = { title: "Demo hours" };

export default async function DemoHoursPage() {
  await requireAdmin();
  const today = miamiDay(new Date());
  const { demoSettings } = await getContent();
  const weekly = await db.select().from(demoAvailability).orderBy(asc(demoAvailability.startMinute));
  const blocks = await db.select({ day: demoBlocks.day, reason: demoBlocks.reason }).from(demoBlocks).where(gte(demoBlocks.day, today)).orderBy(asc(demoBlocks.day));
  const upcoming = await db.select({ startsAt: demoBookings.startsAt }).from(demoBookings)
    .where(and(inArray(demoBookings.status, ["requested", "confirmed"]), gte(demoBookings.startsAt, miamiToDate(today, 0))));

  const week: Range[][] = Array.from({ length: 7 }, (_, d) => weekly.filter((w) => w.weekday === d).map((w) => ({ start: w.startMinute, end: w.endMinute })));
  const booked: Record<string, number> = {};
  for (const b of upcoming) booked[miamiDay(b.startsAt)] = (booked[miamiDay(b.startsAt)] ?? 0) + 1;

  return (
    <>
      <PageHead title="Demo hours" hint="When customers can book a demo, in Miami time. Changes here do not move or cancel demos that are already booked." back={{ href: "/admin/demos", label: "demos" }} />
      <div className="grid max-w-3xl gap-8">
        <Panel title="Weekly hours" flush><WeekForm week={week} slotMinutes={demoSettings.slotMinutes} /></Panel>
        <Panel title="Demo settings"><DemoSettingsForm settings={demoSettings} /></Panel>
        <Panel title="Blocked days" hint="Holidays, trips, or any day you cannot do demos." flush><BlockedDays blocks={blocks} booked={booked} today={today} /></Panel>
      </div>
    </>
  );
}
