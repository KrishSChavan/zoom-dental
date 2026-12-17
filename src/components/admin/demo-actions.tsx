"use client";

import Link from "next/link";
import { useState } from "react";
import { changeDemoStatus, moveDemo, restoreDemoTime, saveDemoNote } from "@/app/admin/(app)/demos/actions";
import { Button } from "@/components/ui/button";
import { cx } from "@/components/ui/cx";
import { Confirm, Dialog } from "@/components/ui/dialog";
import { Select, TextArea } from "@/components/ui/field";
import type { DemoStatus, OpenDay } from "@/lib/bookings";
import { formatDateTime, formatDay, formatTime } from "@/lib/time";
import { SaveRow, useRun, useSaved } from "./save";

export function ConfirmDemo({ id, name }: { id: number; name: string }) {
  const { run, busy } = useRun();
  return (
    <Button busy={busy} aria-label={`Confirm the demo for ${name}`} onClick={() => run(
      () => changeDemoStatus(id, "confirmed"), `Confirmed. Call or email ${name} to let them know.`,
      { undo: () => changeDemoStatus(id, "requested") },
    )}>Confirm</Button>
  );
}

export function DemoActions({ id, name, status, startsAt, started, days }: {
  id: number; name: string; status: DemoStatus; startsAt: string; started: boolean; days: OpenDay[];
}) {
  const { run, busy, error } = useRun();
  const [asking, setAsking] = useState(false);
  const change = (to: DemoStatus, done: string) => run(() => changeDemoStatus(id, to), done, { undo: () => changeDemoStatus(id, status), after: () => setAsking(false) });

  if (status === "completed") return <Button variant="secondary" busy={busy} onClick={() => change("confirmed", "Marked as not completed")}>Mark as not completed</Button>;
  if (status === "cancelled") return <Button variant="secondary" busy={busy} onClick={() => change("requested", "Demo restored as a new request")}>Restore this demo</Button>;
  return (
    <div className="flex flex-wrap gap-3">
      {status === "requested" && <ConfirmDemo id={id} name={name} />}
      {status === "confirmed" && <Button variant={started ? "primary" : "secondary"} busy={busy} onClick={() => change("completed", "Marked completed")}>Mark completed</Button>}
      <MoveDemo id={id} startsAt={startsAt} days={days} />
      <Button variant="danger" onClick={() => setAsking(true)}>Cancel demo</Button>
      <Confirm open={asking} onClose={() => setAsking(false)} busy={busy} title="Cancel this demo?" action="Cancel demo"
        body={error ?? `The time opens up for someone else. ${name} is not told automatically, so call or email them.`}
        onConfirm={() => change("cancelled", "Demo cancelled")} />
    </div>
  );
}

function MoveDemo({ id, startsAt, days }: { id: number; startsAt: string; days: OpenDay[] }) {
  const { run, busy, error } = useRun();
  const [open, setOpen] = useState(false);
  const [day, setDay] = useState("");
  const [time, setTime] = useState("");
  const choices = days.map((d) => ({ ...d, slots: d.slots.filter((s) => s.startsAt !== startsAt) })).filter((d) => d.slots.length);
  const slots = choices.find((d) => d.day === day)?.slots;
  const move = () => {
    let was = { startsAt: "", endsAt: "" }; // the old time, from the server, which Undo puts back
    run(async () => {
      const r = await moveDemo(id, time);
      if (r.ok) was = r.data;
      return r;
    }, `Moved to ${formatDateTime(new Date(time))}. Call or email them to let them know.`, {
      undo: () => restoreDemoTime(id, was.startsAt, was.endsAt), after: () => setOpen(false),
    });
  };

  return (
    <>
      <Button variant="secondary" onClick={() => { setDay(""); setTime(""); setOpen(true); }}>Move to another time</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Move to another time" footer={<>
        {error && <p role="alert" className="mb-3 text-bad">{error}</p>}
        <Button className="w-full" disabled={!time} busy={busy} onClick={move}>{time ? `Move to ${formatDateTime(new Date(time))}` : "Choose a day and time"}</Button>
      </>}>
        {choices.length === 0 ? (
          <p>There are no open times. <Link href="/admin/demos/hours" className="font-medium text-blue underline underline-offset-4">Change demo hours</Link> to add some.</p>
        ) : (
          <div className="grid gap-5">
            <p className="text-muted">Now {formatDateTime(new Date(startsAt))}. All times are Miami time.</p>
            <Select label="Day" value={day} onChange={(e) => { setDay(e.target.value); setTime(""); }}>
              <option value="" disabled>Choose a day</option>
              {choices.map((d) => <option key={d.day} value={d.day}>{formatDay(d.day, { weekday: "long", month: "long", day: "numeric" })}</option>)}
            </Select>
            {slots && (
              <fieldset>
                <legend className="mb-2 font-medium">Start time</legend>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {slots.map((s) => (
                    <label key={s.startsAt} className={cx("grid min-h-11 cursor-pointer place-items-center rounded-lg border transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-blue",
                      time === s.startsAt ? "border-blue bg-blue text-white" : "border-ink/25 hover:border-ink")}>
                      <input type="radio" name="time" className="sr-only" checked={time === s.startsAt} onChange={() => setTime(s.startsAt)} />
                      {formatTime(new Date(s.startsAt))}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
          </div>
        )}
      </Dialog>
    </>
  );
}

export function DemoNote({ id, note }: { id: number; note: string }) {
  const form = useSaved(note, (text) => saveDemoNote(id, text));
  return (
    <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); form.save(); }}>
      <TextArea label="Private note" hint="Only you see this." maxLength={2000} value={form.value} onChange={(e) => form.set(e.target.value)} />
      <SaveRow label="Save note" form={form} />
    </form>
  );
}
