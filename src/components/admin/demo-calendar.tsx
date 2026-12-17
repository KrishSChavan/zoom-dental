import Link from "next/link";
import type { Demo } from "@/app/admin/(app)/demos/data";
import { cx } from "@/components/ui/cx";
import { ArrowLeft, ArrowRight } from "@/components/ui/icons";
import { addDays, type Day, formatDay, formatTime, miamiDay, weekdayOf } from "@/lib/time";
import { Empty, Status, statusLabel } from "./parts";

const dot = { requested: "bg-blue", confirmed: "bg-good", completed: "bg-good", cancelled: "bg-muted/60" };
const arrow = "grid size-11 place-items-center rounded-full border border-ink/25 bg-white transition-colors hover:border-ink";

/** One month. A grid where there is room, and a plain day-by-day list on phones. */
export function DemoCalendar({ first, demos, blocks, today }: { first: Day; demos: Demo[]; blocks: { day: Day; reason: string }[]; today: Day }) {
  const month = first.slice(0, 7);
  const monthHref = (day: Day) => `/admin/demos?month=${day.slice(0, 7)}`;
  const weeks: Day[][] = [];
  for (let d = addDays(first, -weekdayOf(first)); d.slice(0, 7) <= month; d = addDays(d, 7)) weeks.push(Array.from({ length: 7 }, (_, i) => addDays(d, i)));
  const on = (day: Day) => demos.filter((d) => miamiDay(d.startsAt) === day);
  const blockOn = (day: Day) => blocks.find((b) => b.day === day);
  const busyDays = weeks.flat().filter((d) => d.startsWith(month) && (on(d).length || blockOn(d)));

  return (
    <section aria-labelledby="month">
      <div className="flex items-center justify-between gap-4 p-5">
        <h2 id="month" className="text-xl">{formatDay(first, { month: "long", year: "numeric" })}</h2>
        <div className="flex items-center gap-2">
          {month !== today.slice(0, 7) && <Link href="/admin/demos" scroll={false} className="mr-2 flex min-h-11 items-center text-blue underline underline-offset-4">This month</Link>}
          <Link href={monthHref(addDays(first, -1))} scroll={false} aria-label="Previous month" className={arrow}><ArrowLeft /></Link>
          <Link href={monthHref(addDays(first, 31))} scroll={false} aria-label="Next month" className={arrow}><ArrowRight /></Link>
        </div>
      </div>

      <table className="hidden w-full table-fixed border-collapse md:table" aria-labelledby="month">
        <thead><tr>{weeks[0].map((d) => <th key={d} scope="col" className="border-y border-line px-2.5 py-2 text-left text-sm font-medium text-muted">{formatDay(d, { weekday: "short" })}</th>)}</tr></thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0]}>
              {week.map((d) => {
                const block = blockOn(d);
                return (
                  <td key={d} className={cx("h-26 border-b border-line p-1.5 align-top not-last:border-r", !d.startsWith(month) ? "bg-paper/60" : block && "bg-paper")}>
                    {d.startsWith(month) && (
                      <>
                        <span className={cx("grid size-7 place-items-center rounded-full text-sm tabular-nums", d === today ? "bg-ink text-white" : "text-muted")} aria-label={formatDay(d, { month: "long", day: "numeric" }) + (d === today ? ", today" : "")}>{Number(d.slice(8))}</span>
                        {block && <p className="px-1 py-1 text-sm text-muted">Blocked{block.reason && `: ${block.reason}`}</p>}
                        {on(d).map((b) => (
                          <Link key={b.id} href={`/admin/demos/${b.id}`} className="mt-0.5 block rounded-md px-1 py-1 text-sm leading-snug hover:bg-tint">
                            <span className="flex items-center gap-1.5 text-muted"><span className={cx("size-2 shrink-0 rounded-full", dot[b.status])} aria-hidden="true" />{formatTime(b.startsAt)}<span className="sr-only">, {statusLabel(b.status)}</span></span>
                            <span className="line-clamp-2 font-medium">{b.practice}</span>
                          </Link>
                        ))}
                      </>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="border-t border-line md:hidden">
        {busyDays.length === 0 && <Empty>No demos this month.</Empty>}
        {busyDays.map((d) => {
          const block = blockOn(d);
          return (
            <div key={d} className="border-b border-line px-5 py-4 last:border-b-0">
              <h3 className="text-muted">{formatDay(d)}{d === today && ", today"}</h3>
              {block && <p className="mt-1">Blocked{block.reason && `: ${block.reason}`}</p>}
              {on(d).map((b) => (
                <Link key={b.id} href={`/admin/demos/${b.id}`} className="mt-1 block py-1.5 hover:underline">
                  <span className="block font-medium">{formatTime(b.startsAt)}, {b.practice}</span>
                  <Status value={b.status} />
                </Link>
              ))}
            </div>
          );
        })}
      </div>
    </section>
  );
}
