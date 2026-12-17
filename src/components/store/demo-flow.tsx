"use client";

import { AnimatePresence, motion } from "motion/react";
import { unstable_rethrow, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { requestDemo } from "@/app/(store)/demo/actions";
import type { DemoChoices, DemoMachine } from "@/app/(store)/demo/data";
import { ProductPicture } from "@/components/art";
import { Button } from "@/components/ui/button";
import { cx } from "@/components/ui/cx";
import { Field, TextArea } from "@/components/ui/field";
import { Glass } from "@/components/ui/glass";
import { CheckIcon } from "@/components/ui/icons";
import { plural } from "@/lib/format";
import { type Day, formatDay, formatLongDate, formatTime, miamiDay } from "@/lib/time";
import { DemoCalendar } from "./demo-calendar";
import { demoLength, telHref } from "./demo-text";

const MAX = 5;
const HEADINGS = ["Choose the equipment", "Choose a day and time", "Where should we come?"];
const BLANK = { name: "", practice: "", email: "", phone: "", line1: "", line2: "", city: "", state: "", zip: "", customerNote: "", website: "" };
type Details = typeof BLANK;

export function DemoFlow({ pickedId, minutes, phone, ...initial }: DemoChoices & { pickedId?: number; minutes: number; phone: string }) {
  const params = useSearchParams();
  const [{ machines, days }, setChoices] = useState<DemoChoices>(initial);
  const [ids, setIds] = useState(pickedId ? [pickedId] : []);
  const [day, setDay] = useState<Day | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [details, setDetails] = useState(BLANK);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busy, startTransition] = useTransition();
  const top = useRef<HTMLDivElement>(null);
  const times = useRef<HTMLElement>(null);
  const form = useRef<HTMLFormElement>(null);

  // The step lives in the address, so the browser's Back button moves between steps too.
  const reached = !ids.length ? 1 : !time ? 2 : 3;
  const step = Math.min(Math.max(Number(params.get("step")) || 1, 1), reached);
  const chosen = machines.filter((m) => ids.includes(m.id));
  const slots = days.find((d) => d.day === day)?.slots;

  const lastStep = useRef(step);
  useEffect(() => {
    if (lastStep.current === step) return;
    lastStep.current = step;
    top.current?.scrollIntoView({ behavior: "smooth" });
    top.current?.querySelector("h2")?.focus({ preventScroll: true });
  }, [step]);

  useEffect(() => {
    if (message) form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [message]);

  // On a phone the times sit below the calendar, behind the bar, until scrolled to.
  useEffect(() => {
    if (day) times.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [day]);

  function showStep(n: number) {
    const q = new URLSearchParams(params);
    q.set("step", String(n));
    window.history.pushState(null, "", `?${q}`);
  }
  function goTo(n: number) {
    setMessage(null);
    showStep(n);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setMessage(null);
    startTransition(async () => {
      try {
        const reply = await requestDemo({ ...details, productIds: ids, startsAt: time });
        setErrors(reply.errors ?? {});
        setMessage(reply.message);
        if (!reply.choices) return;
        // Drop only what is gone, and go back to the step where it is chosen.
        const { choices } = reply;
        setChoices(choices);
        if (!choices.days.some((d) => d.day === day)) setDay(null);
        if (!choices.days.some((d) => d.slots.some((s) => s.startsAt === time))) { setTime(null); showStep(2); }
        const listed = ids.filter((id) => choices.machines.some((m) => m.id === id));
        if (listed.length < ids.length) { setIds(listed); showStep(1); }
      } catch (error) {
        unstable_rethrow(error); // success arrives as a redirect
        setMessage("We could not reach the server. Check your connection and try again.");
      }
    });
  }

  if (!machines.length || !days.length) {
    return (
      <div className="mt-12 max-w-[40rem] border-t border-line pt-8">
        <h2 className="text-2xl tracking-tight">{machines.length ? "No open times right now" : "No equipment to show right now"}</h2>
        <p className="mt-3 text-lg">Call <a className="whitespace-nowrap text-blue underline underline-offset-4" href={telHref(phone)}>{phone}</a> and we will arrange a demo with you.</p>
      </div>
    );
  }

  const alert = message && <p role="alert" className="mb-2 text-bad">{message}</p>;
  const field = (name: keyof Details) => ({
    name, value: details[name], error: errors[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setDetails({ ...details, [name]: e.target.value });
      if (errors[name]) setErrors({ ...errors, [name]: undefined });
    },
  });

  return (
    <div ref={top} className="mt-12">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-line pb-4">
        <h2 tabIndex={-1} className="text-2xl tracking-tight outline-none sm:text-3xl">{HEADINGS[step - 1]}</h2>
        <p className="text-muted">Step {step} of 3</p>
      </div>

      <AnimatePresence initial={false}>
        <motion.div key={step} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="pt-6">
          {step === 1 && (
            <>
              {alert}
              <fieldset>
                <legend className="mb-6 text-muted">You can see up to {MAX} machines in one visit.</legend>
                <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
                  {machines.map((m) => (
                    <MachineOption key={m.id} machine={m} on={ids.includes(m.id)} disabled={ids.length >= MAX && !ids.includes(m.id)}
                      onChange={(on) => { setMessage(null); setIds(on ? [...ids, m.id] : ids.filter((id) => id !== m.id)); }} />
                  ))}
                </div>
              </fieldset>
              <Bar text={!chosen.length ? "Choose at least one machine." : chosen.length === 1 ? chosen[0].name : `${plural(chosen.length, "machine")} chosen${chosen.length === MAX ? ", the most for one visit" : ""}`}>
                <Button disabled={!chosen.length} onClick={() => goTo(2)}>Choose a time</Button>
              </Bar>
            </>
          )}

          {step === 2 && (
            <>
              {alert}
              <p className="mb-6 text-muted">Times are Miami time. A demo takes {demoLength(minutes)}.</p>
              <div className="grid items-start gap-x-16 gap-y-8 lg:grid-cols-[1.15fr_1fr]">
                <DemoCalendar open={days.map((d) => d.day)} value={day}
                  onChange={(d) => { setDay(d); setTime((t) => (t && miamiDay(new Date(t)) === d ? t : null)); }} />
                <section ref={times} aria-labelledby="demo-day" className="scroll-mb-36 border-line max-lg:border-t max-lg:pt-6 lg:pt-2">
                  <h3 id="demo-day" aria-live="polite" className="text-xl tracking-tight">{day ? formatDay(day, { weekday: "long", month: "long", day: "numeric" }) : "Open times"}</h3>
                  {slots ? (
                    <motion.div key={day} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2">
                      {slots.map((s) => (
                        <button key={s.startsAt} type="button" aria-pressed={s.startsAt === time} onClick={() => { setMessage(null); setTime(s.startsAt); }}
                          className={cx("h-12 rounded-lg border font-medium tabular-nums transition-colors", s.startsAt === time ? "border-blue bg-blue text-white" : "border-ink/20 bg-white hover:border-blue hover:text-blue")}>
                          {formatTime(new Date(s.startsAt))}
                        </button>
                      ))}
                    </motion.div>
                  ) : <p className="mt-2 text-muted">Choose a day to see its open times.</p>}
                </section>
              </div>
              <Bar text={time ? `${formatDay(miamiDay(new Date(time)))}, ${formatTime(new Date(time))}` : "Choose a day and time."}>
                <Button variant="secondary" onClick={() => goTo(1)}>Back</Button>
                <Button disabled={!time} onClick={() => goTo(3)}>Add your details</Button>
              </Bar>
            </>
          )}

          {step === 3 && time && (
            <div className="grid items-start gap-x-16 gap-y-10 pt-2 lg:grid-cols-[20rem_1fr]">
              <Summary machines={chosen} time={time} minutes={minutes} goTo={goTo} />
              <form ref={form} onSubmit={submit} noValidate className="max-w-[44rem]">
                <div className="grid gap-x-5 gap-y-5 sm:grid-cols-6">
                  <Field label="Your name" autoComplete="name" required maxLength={120} className="sm:col-span-3" {...field("name")} />
                  <Field label="Practice or lab" autoComplete="organization" required maxLength={120} className="sm:col-span-3" {...field("practice")} />
                  <Field label="Email" type="email" autoComplete="email" required maxLength={200} className="sm:col-span-3" {...field("email")} />
                  <Field label="Phone" type="tel" autoComplete="tel" required maxLength={30} className="sm:col-span-3" {...field("phone")} />
                  <Field label="Street address" autoComplete="address-line1" required maxLength={120} className="sm:col-span-4" {...field("line1")} />
                  <Field label="Suite (optional)" autoComplete="address-line2" maxLength={120} className="sm:col-span-2" {...field("line2")} />
                  <Field label="City" autoComplete="address-level2" required maxLength={120} className="sm:col-span-3" {...field("city")} />
                  <div className="grid grid-cols-2 gap-x-5 sm:col-span-3">
                    <Field label="State" autoComplete="address-level1" required maxLength={30} {...field("state")} />
                    <Field label="ZIP code" autoComplete="postal-code" inputMode="numeric" required maxLength={10} {...field("zip")} />
                  </div>
                  <TextArea label="Anything we should know? (optional)" hint="Parking, the cases you run, or what you want to compare." maxLength={1000} className="sm:col-span-6" {...field("customerNote")} />
                </div>
                <div aria-hidden="true" className="sr-only"><label>Leave this empty<input tabIndex={-1} autoComplete="off" name="website" value={details.website} onChange={(e) => setDetails({ ...details, website: e.target.value })} /></label></div>
                <div className="mt-8 grid gap-2">
                  {alert}
                  <div className="flex flex-wrap gap-3">
                    <Button type="submit" size="lg" busy={busy}>{busy ? "Sending request" : "Request this demo"}</Button>
                    <Button variant="secondary" size="lg" onClick={() => goTo(2)}>Back</Button>
                  </div>
                </div>
              </form>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function MachineOption({ machine: m, on, disabled, onChange }: { machine: DemoMachine; on: boolean; disabled: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className={cx("block rounded-lg has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-blue", disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer")}>
      <span className="relative block">
        <span className={cx("block aspect-square rounded-lg border-2 p-[10%] transition-colors", on ? "border-blue bg-white" : "border-transparent bg-tint", !on && !disabled && "hover:border-ink/25")}>
          <ProductPicture product={m} className="size-full" />
        </span>
        {/* The real checkbox, drawn as a circle on the corner of the picture. */}
        <span className={cx("absolute top-2 left-2 grid size-7 place-items-center", on && "pop")}>
          <input type="checkbox" checked={on} disabled={disabled} onChange={(e) => onChange(e.target.checked)}
            className="col-start-1 row-start-1 size-full appearance-none rounded-full border border-ink bg-white outline-none transition-colors checked:border-good checked:bg-good" />
          {on && <span className="pointer-events-none col-start-1 row-start-1 text-white"><CheckIcon /></span>}
        </span>
      </span>
      <span className="mt-3 block"><span className="block font-medium">{m.name}</span><span className="block text-sm text-muted">{m.category}</span></span>
    </label>
  );
}

/** Keeps the choice so far and the next button in reach on long steps. */
function Bar({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <div className="sticky bottom-4 z-10 mt-10">
      <Glass radius={14} className="glass-dense flex flex-wrap items-center justify-between gap-x-6 gap-y-2 p-3 sm:pl-5">
        <p aria-live="polite" className="font-medium max-sm:px-1">{text}</p>
        <div className="flex gap-2 max-sm:w-full max-sm:*:flex-1">{children}</div>
      </Glass>
    </div>
  );
}

function Summary({ machines, time, minutes, goTo }: { machines: DemoMachine[]; time: string; minutes: number; goTo: (step: number) => void }) {
  const change = (step: number, what: string) => (
    <button type="button" onClick={() => goTo(step)} aria-label={`Change ${what}`} className="-my-2.5 min-h-11 shrink-0 text-blue underline underline-offset-4">Change</button>
  );
  return (
    <section aria-label="Your choices">
      <div className="flex items-start justify-between gap-4 border-b border-line pb-5">
        <p><span className="block font-medium">{formatLongDate(new Date(time))}</span>{formatTime(new Date(time))}, Miami time<span className="block text-muted">Takes {demoLength(minutes)}</span></p>
        {change(2, "day and time")}
      </div>
      <div className="flex items-start justify-between gap-4 pt-5">
        <ul className="grid gap-3">
          {machines.map((m) => (
            <li key={m.id} className="flex items-center gap-3">
              <span className="size-12 shrink-0 rounded-lg bg-tint p-1"><ProductPicture product={m} className="size-full" /></span>{m.name}
            </li>
          ))}
        </ul>
        {change(1, "equipment")}
      </div>
    </section>
  );
}
