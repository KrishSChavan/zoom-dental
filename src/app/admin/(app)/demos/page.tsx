import { and, desc, eq, gte, inArray, lt, ne } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { ConfirmDemo } from "@/components/admin/demo-actions";
import { DemoCalendar } from "@/components/admin/demo-calendar";
import { Empty, PageHead, Panel, Status } from "@/components/admin/parts";
import { Tabs } from "@/components/admin/tabs";
import { ButtonLink } from "@/components/ui/button";
import { db } from "@/db";
import { demoBlocks, demoBookings } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { addDays, formatDate, formatTime, isDay, miamiDay, miamiToDate } from "@/lib/time";
import { type Demo, loadDemos } from "./data";

export const metadata: Metadata = { title: "Demos" };

const VIEWS = { calendar: "Calendar", upcoming: "Upcoming", past: "Past", cancelled: "Cancelled" };
const NONE = { upcoming: "No demos coming up.", past: "No past demos yet.", cancelled: "No cancelled demos." };

export default async function DemosPage({ searchParams }: PageProps<"/admin/demos">) {
  await requireAdmin();
  const q = await searchParams;
  const view = q.view === "upcoming" || q.view === "past" || q.view === "cancelled" ? q.view : "calendar";
  const now = new Date();
  const requests = await loadDemos(eq(demoBookings.status, "requested"));

  return (
    <>
      <PageHead title="Demos" hint="All times are Miami time. Customers are not emailed automatically yet, so call or email them when you confirm, move or cancel."
        action={<ButtonLink href="/admin/demos/hours" variant="secondary">Change demo hours</ButtonLink>} />

      <Panel title="New requests" flush className="mb-10">
        {requests.length === 0 ? <Empty>No new requests. They show up here as soon as someone books.</Empty> : (
          <ul>
            {requests.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 border-b border-line p-5 last:border-b-0">
                <div className="min-w-0 sm:flex sm:gap-8">
                  <When demo={d} past={d.endsAt < now} />
                  <div className="mt-2 sm:mt-0">
                    <p className="font-medium">{d.practice}</p>
                    <p className="text-muted">{d.name}, {d.machines.join(" and ")}</p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <ButtonLink href={`/admin/demos/${d.id}`} variant="secondary" aria-label={`Open the demo for ${d.name}`}>Open</ButtonLink>
                  <ConfirmDemo id={d.id} name={d.name} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Tabs label="Show demos" current={view} tabs={Object.entries(VIEWS).map(([id, name]) => ({ id, name, href: id === "calendar" ? "/admin/demos" : `/admin/demos?view=${id}` }))} />
      <Panel flush className="mt-5">
        {view === "calendar" ? <Month month={q.month} now={now} /> : <DemoList view={view} now={now} />}
      </Panel>
    </>
  );
}

const When = ({ demo, past }: { demo: Demo; past?: boolean }) => (
  <div className="w-44 shrink-0">
    <p className="font-medium">{formatDate(demo.startsAt)}</p>
    <p className="text-muted">{formatTime(demo.startsAt)} to {formatTime(demo.endsAt)}</p>
    {past && <p className="text-sm text-bad">This time has passed</p>}
  </div>
);

async function Month({ month, now }: { month: unknown; now: Date }) {
  const today = miamiDay(now);
  const first = isDay(`${month}-01`) ? `${month}-01` : `${today.slice(0, 7)}-01`;
  const next = `${addDays(first, 31).slice(0, 7)}-01`;
  const demos = await loadDemos(and(ne(demoBookings.status, "cancelled"), gte(demoBookings.startsAt, miamiToDate(first, 0)), lt(demoBookings.startsAt, miamiToDate(next, 0))));
  const blocks = await db.select().from(demoBlocks).where(and(gte(demoBlocks.day, first), lt(demoBlocks.day, next)));
  return <DemoCalendar first={first} demos={demos} blocks={blocks} today={today} />;
}

async function DemoList({ view, now }: { view: keyof typeof NONE; now: Date }) {
  const demos = await loadDemos(
    view === "cancelled" ? eq(demoBookings.status, "cancelled")
      : view === "past" ? and(lt(demoBookings.endsAt, now), ne(demoBookings.status, "cancelled"))
      : and(gte(demoBookings.endsAt, now), inArray(demoBookings.status, ["requested", "confirmed"])),
    view === "upcoming" ? undefined : desc(demoBookings.startsAt),
  );
  if (!demos.length) return <Empty>{NONE[view]}</Empty>;
  return (
    <ul>
      {demos.map((d) => (
        <li key={d.id} className="border-b border-line last:border-b-0">
          <Link href={`/admin/demos/${d.id}`} className="grid gap-x-8 gap-y-2 p-5 -outline-offset-2 transition-colors hover:bg-paper/60 sm:grid-cols-[11rem_1fr_9rem]">
            <When demo={d} />
            <div className="min-w-0"><p className="font-medium">{d.practice}</p><p className="text-muted">{d.name}, {d.machines.join(" and ")}</p></div>
            <Status value={d.status} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
