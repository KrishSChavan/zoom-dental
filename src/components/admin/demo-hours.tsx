"use client";

import { useState } from "react";
import { saveSection } from "@/app/admin/(app)/content/actions";
import { blockDay, saveWeek, unblockDay } from "@/app/admin/(app)/demos/hours/actions";
import { dayProblem, type Range } from "@/app/admin/(app)/demos/hours/rules";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/field";
import { CloseIcon } from "@/components/ui/icons";
import type { Content } from "@/lib/content-schema";
import { plural } from "@/lib/format";
import { type Day, formatDay, formatMinutes } from "@/lib/time";
import { useUnsaved } from "./leave-guard";
import { SaveRow, useRun, useSaved } from "./save";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONDAY_FIRST = [1, 2, 3, 4, 5, 6, 0];
const HALF_HOURS = Array.from({ length: 37 }, (_, i) => 300 + i * 30); // 5:00 AM to 11:00 PM
const withCurrent = (list: number[], current: number) => (list.includes(current) ? list : [...list, current].sort((a, b) => a - b));
const quiet = "min-h-11 text-muted underline underline-offset-4 hover:text-ink";

function startTimes(ranges: Range[], length: number) {
  return [...ranges].sort((a, b) => a.start - b.start).flatMap((r) => {
    const out: number[] = [];
    for (let m = r.start; m + length <= r.end; m += length) out.push(m);
    return out;
  });
}

export function WeekForm({ week, slotMinutes }: { week: Range[][]; slotMinutes: number }) {
  const form = useSaved(week, saveWeek);
  const setDay = (day: number, ranges: Range[]) => form.set(form.value.map((r, i) => (i === day ? ranges : r)));
  const invalid = form.value.some(dayProblem);

  return (
    <form onSubmit={(e) => { e.preventDefault(); if (!invalid) form.save(); }}>
      {MONDAY_FIRST.map((day) => {
        const ranges = form.value[day];
        const problem = dayProblem(ranges);
        const starts = startTimes(ranges, slotMinutes);
        const last = Math.max(0, ...ranges.map((r) => r.end));
        return (
          <fieldset key={day} className="border-b border-line px-5 py-4 sm:grid sm:grid-cols-[8rem_1fr] sm:gap-4">
            <legend className="sr-only">{DAYS[day]}</legend>
            <div className="flex min-h-11 items-center self-start font-medium" aria-hidden="true">{DAYS[day]}</div>
            <div className="grid min-w-0 grid-cols-1 gap-2">
              {ranges.map((r, i) => {
                const set = (change: Partial<Range>) => setDay(day, ranges.map((x, j) => (j === i ? { ...x, ...change } : x)));
                const n = ranges.length > 1 ? ` (${i + 1})` : "";
                return (
                  <div key={i} className="flex items-center gap-1 sm:gap-2">
                    {(["start", "end"] as const).map((edge) => (
                      <span key={edge} className="contents">
                        {edge === "end" && <span className="text-muted">to</span>}
                        <Select hideLabel label={`${DAYS[day]} ${edge}${n}`} className="min-w-0 flex-1 sm:max-w-34" value={r[edge]} onChange={(e) => set({ [edge]: Number(e.target.value) })}>
                          {withCurrent(HALF_HOURS, r[edge]).map((m) => <option key={m} value={m}>{formatMinutes(m)}</option>)}
                        </Select>
                      </span>
                    ))}
                    <button type="button" className="-mr-3 grid size-11 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-paper hover:text-ink" aria-label={`Remove ${DAYS[day]} ${formatMinutes(r.start)} to ${formatMinutes(r.end)}`} onClick={() => setDay(day, ranges.filter((_, j) => j !== i))}><CloseIcon /></button>
                  </div>
                );
              })}
              <div className="flex flex-wrap items-center gap-x-5">
                {ranges.length === 0 && <span className="text-muted">Closed</span>}
                {(ranges.length === 0 || (ranges.length < 6 && last < 1320)) && (
                  <button type="button" className="min-h-11 text-blue underline underline-offset-4" aria-label={`Add hours on ${DAYS[day]}`}
                    onClick={() => setDay(day, [...ranges, ranges.length ? { start: last + 60, end: Math.min(last + 240, 1380) } : { start: 540, end: 1020 }])}>
                    {ranges.length ? "Add more hours" : "Add hours"}
                  </button>
                )}
              </div>
              {problem ? <p role="alert" className="text-sm text-bad">{problem}</p>
                : ranges.length > 0 && <p className="text-sm text-muted">{starts.length ? `Customers can start at ${starts.map(formatMinutes).join(", ")}.` : `Too short for a demo of ${plural(slotMinutes, "minute")}, so nobody can book this day.`}</p>}
            </div>
          </fieldset>
        );
      })}
      <div className="p-5"><SaveRow label="Save weekly hours" form={form} invalid={invalid} /></div>
    </form>
  );
}

const hours = (n: number) => (n === 0 ? "No notice needed" : n < 24 || n % 24 ? plural(n, "hour") : plural(n / 24, "day"));
const length = (m: number) => (m < 60 ? `${m} minutes` : m % 60 ? `${Math.floor(m / 60)} hr ${m % 60} min` : plural(m / 60, "hour"));

export function DemoSettingsForm({ settings }: { settings: Content["demoSettings"] }) {
  const form = useSaved(settings, (v) => saveSection("demoSettings", v));
  const pick = (key: keyof typeof settings, label: string, hint: string, choices: number[], name: (n: number) => string) => (
    <Select label={label} hint={hint} value={form.value[key]} onChange={(e) => form.set({ ...form.value, [key]: Number(e.target.value) })}>
      {withCurrent(choices, form.value[key]).map((n) => <option key={n} value={n}>{name(n)}</option>)}
    </Select>
  );
  return (
    <form className="grid gap-6" onSubmit={(e) => { e.preventDefault(); form.save(); }}>
      <div className="grid gap-5 sm:grid-cols-3">
        {pick("slotMinutes", "Length of a demo", "Include setup and travel time.", [30, 45, 60, 90, 120, 150, 180, 240], length)}
        {pick("noticeHours", "Notice you need", "The soonest someone can book.", [0, 4, 12, 24, 48, 72, 168, 336], hours)}
        {pick("daysAhead", "How far ahead", "The latest day someone can book.", [14, 30, 45, 60, 90, 120], (n) => `${n} days`)}
      </div>
      <SaveRow label="Save demo settings" form={form} />
    </form>
  );
}

export function BlockedDays({ blocks, booked, today }: { blocks: { day: Day; reason: string }[]; booked: Record<Day, number>; today: Day }) {
  const { run, busy } = useRun();
  const [day, setDay] = useState("");
  const [reason, setReason] = useState("");
  useUnsaved(day !== "" || reason !== "");
  const demos = booked[day] ?? 0;
  return (
    <>
      <form className="grid gap-4 border-b border-line p-5" onSubmit={(e) => {
        e.preventDefault();
        run(() => blockDay(day, reason), `${formatDay(day)} is blocked`, { undo: () => unblockDay(day), after: () => { setDay(""); setReason(""); } });
      }}>
        <div className="grid items-start gap-4 sm:grid-cols-[12rem_1fr]">
          <Field label="Date" type="date" required min={today} value={day} onChange={(e) => setDay(e.target.value)} />
          <Field label="Reason (optional)" hint="Only you see this." maxLength={80} value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
        {demos > 0 && <p role="status" className="text-bad">{plural(demos, "demo is", "demos are")} already booked that day. Blocking it does not cancel {demos === 1 ? "it" : "them"}.</p>}
        <div><Button type="submit" busy={busy} disabled={!day}>Block this day</Button></div>
      </form>
      {blocks.length === 0 ? <p className="p-5 text-muted">No blocked days coming up.</p> : (
        <ul>
          {blocks.map((b) => (
            <li key={b.day} className="flex items-center justify-between gap-4 border-b border-line px-5 py-3 last:border-b-0">
              <div className="min-w-0">
                <p className="font-medium">{formatDay(b.day, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</p>
                {b.reason && <p className="break-words text-muted">{b.reason}</p>}
                {booked[b.day] && <p className="text-sm text-bad">{plural(booked[b.day], "demo")} still booked</p>}
              </div>
              <button type="button" className={quiet} disabled={busy} aria-label={`Unblock ${formatDay(b.day)}`}
                onClick={() => run(() => unblockDay(b.day), `${formatDay(b.day)} is open again`, { undo: () => blockDay(b.day, b.reason) })}>Unblock</button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
