"use client";

import { motion } from "motion/react";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { cx } from "@/components/ui/cx";
import { ArrowLeft, ArrowRight } from "@/components/ui/icons";
import { addDays, type Day, formatDay, weekdayOf } from "@/lib/time";

const WEEK = Array.from({ length: 7 }, (_, i) => addDays("2024-09-01", i)); // starts on a Sunday
const ARROWS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
const monthOf = (day: Day) => day.slice(0, 7);

/** One month at a time. Only days in `open` can be chosen. Arrow keys jump between them. */
export function DemoCalendar({ open, value, onChange }: { open: Day[]; value: Day | null; onChange: (day: Day) => void }) {
  const first = open[0], last = open[open.length - 1];
  const [{ month, from }, setView] = useState({ month: monthOf(value ?? first), from: 0 });
  const grid = useRef<HTMLTableElement>(null);
  const isOpen = new Set(open);

  const start = `${month}-01`;
  const days: Day[] = [];
  for (let d = start; monthOf(d) === month; d = addDays(d, 1)) days.push(d);
  const cells = [...Array<null>(weekdayOf(start)).fill(null), ...days];
  const weeks = Array.from({ length: Math.ceil(cells.length / 7) }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  // Tab stops once in the grid: on the chosen day, or the first open one.
  const tabStop = value && monthOf(value) === month ? value : days.find((d) => isOpen.has(d));

  const show = (next: string) => setView({ month: next, from: next === month ? 0 : next > month ? 24 : -24 });

  function onKeyDown(e: React.KeyboardEvent, day: Day) {
    const by = ARROWS[e.key];
    if (!by) return;
    e.preventDefault();
    let to = addDays(day, by);
    while (to >= first && to <= last && !isOpen.has(to)) to = addDays(to, by);
    if (!isOpen.has(to)) return;
    flushSync(() => show(monthOf(to)));
    grid.current?.querySelector<HTMLElement>(`[data-day="${to}"]`)?.focus();
  }

  // Stays focusable at the end of the range, so keyboard users do not lose their place.
  const arrow = (by: -1 | 1, label: string) => {
    const next = monthOf(by < 0 ? addDays(start, -1) : addDays(days[days.length - 1], 1));
    const off = next < monthOf(first) || next > monthOf(last);
    return (
      <button type="button" aria-label={label} aria-disabled={off} onClick={() => !off && show(next)}
        className={cx("grid size-11 place-items-center rounded-lg transition-colors", off ? "cursor-not-allowed opacity-30" : "hover:bg-ink/8")}>
        {by < 0 ? <ArrowLeft /> : <ArrowRight />}
      </button>
    );
  };

  return (
    <div className="overflow-x-clip">
      <div className="mb-2 flex items-center justify-between">
        <h3 id="demo-month" aria-live="polite" className="text-xl tracking-tight">{formatDay(start, { month: "long", year: "numeric" })}</h3>
        <div className="flex gap-1">{arrow(-1, "Previous month")}{arrow(1, "Next month")}</div>
      </div>
      <motion.div key={month} initial={{ opacity: 0, x: from }} animate={{ opacity: 1, x: 0 }}>
        <table ref={grid} role="grid" aria-labelledby="demo-month" className="w-full table-fixed border-separate border-spacing-1">
          <thead>
            <tr>{WEEK.map((d) => (
              <th key={d} scope="col" abbr={formatDay(d, { weekday: "long" })} className="pb-1 text-sm font-normal text-muted">{formatDay(d, { weekday: "short" })}</th>
            ))}</tr>
          </thead>
          <tbody>
            {weeks.map((week, i) => (
              <tr key={i}>
                {week.map((day, j) => (
                  <td key={j} aria-selected={day && isOpen.has(day) ? day === value : undefined} className="p-0">
                    {day && (
                      <button
                        type="button" data-day={day} disabled={!isOpen.has(day)} tabIndex={day === tabStop ? 0 : -1}
                        aria-label={formatDay(day, { weekday: "long", month: "long", day: "numeric" })}
                        onClick={() => onChange(day)} onKeyDown={(e) => onKeyDown(e, day)}
                        className={cx(
                          "h-12 w-full rounded-lg tabular-nums transition-colors",
                          day === value ? "bg-blue font-medium text-white"
                            : isOpen.has(day) ? "border border-ink/20 bg-white font-medium hover:border-blue hover:text-blue"
                            : "text-muted/60",
                        )}
                      >
                        {Number(day.slice(8))}
                      </button>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!tabStop && <p className="mt-3 text-muted">No open days this month.</p>}
      </motion.div>
    </div>
  );
}
