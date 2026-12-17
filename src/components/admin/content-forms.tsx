"use client";

import { motion } from "motion/react";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { saveSection } from "@/app/admin/(app)/content/actions";
import { Button } from "@/components/ui/button";
import { Field, Select, Switch, TextArea } from "@/components/ui/field";
import { type Content, type ContentKey, contentSchemas } from "@/lib/content-schema";
import { SaveRow, type SaveState, useSaved } from "./save";

type Machine = { id: number; name: string; tagline: string; visible: boolean };

/** One section's values, its problems by field, and its Save button. */
function useSection<K extends ContentKey>(key: K, initial: Content[K]) {
  const form = useSaved<Content[K]>(initial, (v) => saveSection(key, v));
  const issues = contentSchemas[key].safeParse(form.value).error?.issues ?? [];
  return {
    ...form,
    patch: (change: Partial<Content[K]>) => form.set({ ...form.value, ...change }),
    invalid: issues.length > 0,
    problem: (field: keyof Content[K]) => issues.find((i) => i.path[0] === field)?.message,
  };
}

/** Counts down only for the last stretch, so it stays out of the way. */
function room(text: string, max: number | null, hint?: string) {
  const left = max! - text.trim().length;
  if (left < 0) return { error: `${-left} characters too long. Shorten it to save.` };
  return { hint: left <= Math.max(3, max! * 0.15) ? `${left} characters left` : hint };
}

function Shell({ form, label, children }: { form: SaveState & { invalid: boolean; save: () => void }; label: string; children: React.ReactNode }) {
  return (
    <form className="grid gap-5" noValidate onSubmit={(e) => { e.preventDefault(); if (!form.invalid) form.save(); }}>
      {children}
      <SaveRow label={label} form={form} invalid={form.invalid} />
    </form>
  );
}

export function AnnouncementForm({ value }: { value: Content["announcement"] }) {
  const form = useSection("announcement", value);
  const { on, text } = form.value;
  return (
    <Shell form={form} label="Save announcement">
      <Switch label="Show the announcement" checked={on} onChange={(v) => form.patch({ on: v })} />
      <Field label="Text" value={text} onChange={(e) => form.patch({ text: e.target.value })}
        {...room(text, contentSchemas.announcement.shape.text.maxLength, on && !text.trim() ? "Nothing shows until you add text." : undefined)} />
    </Shell>
  );
}

export function HeroForm({ value, machines }: { value: Content["hero"]; machines: Machine[] }) {
  const form = useSection("hero", value);
  const { heading, body, productId } = form.value;
  const { shape } = contentSchemas.hero;
  const chosen = machines.find((m) => m.id === productId);
  return (
    <Shell form={form} label="Save top of home page">
      <Field label="Heading" value={heading} onChange={(e) => form.patch({ heading: e.target.value })} error={form.problem("heading")} {...room(heading, shape.heading.maxLength)} />
      <TextArea label="Text" rows={3} value={body} onChange={(e) => form.patch({ body: e.target.value })} {...room(body, shape.body.maxLength)} />
      <Select label="Featured machine" value={chosen ? chosen.id : ""} onChange={(e) => form.patch({ productId: Number(e.target.value) || null })}
        error={chosen && !chosen.visible ? "This machine is hidden, so it does not show. Choose another or unhide it under Products." : undefined}>
        <option value="">None</option>
        {machines.map((m) => <option key={m.id} value={m.id}>{m.name}{!m.visible && " (hidden)"}</option>)}
      </Select>
    </Shell>
  );
}

const MAX_CARDS = 12; // contentSchemas.featured has the final say

export function FeaturedForm({ value, machines }: { value: Content["featured"]; machines: Machine[] }) {
  const form = useSection("featured", value);
  const { heading, productIds } = form.value;
  const list = useRef<HTMLOListElement>(null);
  const [moved, setMoved] = useState("");
  const rest = machines.filter((m) => !productIds.includes(m.id));
  const setIds = (ids: number[]) => form.patch({ productIds: ids });

  const move = (from: number, by: 1 | -1) => {
    const ids = [...productIds];
    const [id] = ids.splice(from, 1);
    ids.splice(from + by, 0, id);
    flushSync(() => { setIds(ids); setMoved(`${machines.find((m) => m.id === id)?.name} is now number ${from + by + 1} of ${ids.length}`); });
    // Moving a row in the page drops keyboard focus, so put it back on the row that moved.
    const buttons = list.current?.children[from + by].querySelectorAll("button");
    const same = buttons?.[by === -1 ? 0 : 1];
    (same?.disabled ? buttons?.[by === -1 ? 1 : 0] : same)?.focus();
  };

  return (
    <Shell form={form} label="Save carousel">
      <Field label="Heading" value={heading} onChange={(e) => form.patch({ heading: e.target.value })} error={form.problem("heading")} {...room(heading, contentSchemas.featured.shape.heading.maxLength)} />
      <div>
        <h3 className="font-medium">Equipment, in the order it shows</h3>
        <p role="status" className="sr-only">{moved}</p>
        {productIds.length === 0 && <p className="mt-2 text-muted">None chosen, so the carousel does not show.</p>}
        <ol ref={list} className="mt-2">
          {productIds.map((id, i) => {
            const m = machines.find((x) => x.id === id)!;
            return (
              <motion.li layout="position" key={id} className="flex flex-wrap items-center justify-between gap-x-4 border-b border-line py-2">
                <div className="min-w-0 py-1">
                  <p><span className="mr-3 inline-block w-5 text-muted tabular-nums">{i + 1}</span><span className="font-medium">{m.name}</span></p>
                  {!m.visible && <p className="ml-8 text-sm text-bad">Hidden, so it does not show</p>}
                </div>
                <div className="ml-8 flex gap-4 sm:ml-0">
                  {([["Up", -1, i === 0], ["Down", 1, i === productIds.length - 1]] as const).map(([word, by, off]) => (
                    <button key={word} type="button" disabled={off} aria-label={`Move ${m.name} ${word.toLowerCase()}`} onClick={() => move(i, by)} className="min-h-11 min-w-11 text-blue underline underline-offset-4 disabled:text-muted disabled:no-underline disabled:opacity-60">{word}</button>
                  ))}
                  <button type="button" aria-label={`Remove ${m.name}`} onClick={() => setIds(productIds.filter((x) => x !== id))} className="min-h-11 text-muted underline underline-offset-4 hover:text-ink">Remove</button>
                </div>
              </motion.li>
            );
          })}
        </ol>
        {productIds.length >= MAX_CARDS ? <p className="mt-4 text-muted">That is the most it can hold. Remove one to add another.</p>
          : rest.length > 0 && <AddMachine rest={rest} onAdd={(id) => setIds([...productIds, id])} />}
      </div>
    </Shell>
  );
}

function AddMachine({ rest, onAdd }: { rest: Machine[]; onAdd: (id: number) => void }) {
  const [id, setId] = useState("");
  const chosen = rest.find((m) => m.id === Number(id));
  return (
    <div className="mt-4 flex items-end gap-3">
      <Select label="Add equipment" className="min-w-0 flex-1" value={chosen ? id : ""} onChange={(e) => setId(e.target.value)}>
        <option value="">Choose equipment</option>
        {rest.map((m) => <option key={m.id} value={m.id}>{m.name}, {m.tagline}{!m.visible && " (hidden)"}</option>)}
      </Select>
      <Button variant="secondary" disabled={!chosen} onClick={() => chosen && onAdd(chosen.id)}>Add</Button>
    </div>
  );
}

export function ContactForm({ value }: { value: Content["contact"] }) {
  const form = useSection("contact", value);
  const field = (key: keyof Content["contact"], label: string, extra: React.ComponentProps<"input"> = {}) => {
    const { shape } = contentSchemas.contact;
    const text = form.value[key];
    return <Field label={label} {...(extra as object)} value={text} onChange={(e) => form.patch({ [key]: e.target.value })} error={form.problem(key)} {...(key === "email" ? {} : room(text, shape[key].maxLength))} />;
  };
  return (
    <Shell form={form} label="Save contact details">
      <div className="grid gap-5 sm:grid-cols-2">{field("phone", "Phone", { type: "tel" })}{field("email", "Email", { type: "email" })}</div>
      {field("address1", "Street address")}
      {field("address2", "Suite or unit (optional)")}
      <div className="grid grid-cols-2 gap-5 sm:grid-cols-[2fr_1fr_1fr]">
        <div className="col-span-2 sm:col-span-1">{field("city", "City")}</div>{field("state", "State")}{field("zip", "ZIP code")}
      </div>
      {field("hours", "Business hours")}
    </Shell>
  );
}

export function PickupForm({ value }: { value: Content["pickup"] }) {
  const form = useSection("pickup", value);
  const { heading, body } = form.value;
  const { shape } = contentSchemas.pickup;
  return (
    <Shell form={form} label="Save pickup text">
      <Field label="Heading" value={heading} onChange={(e) => form.patch({ heading: e.target.value })} error={form.problem("heading")} {...room(heading, shape.heading.maxLength)} />
      <TextArea label="Text" rows={3} value={body} onChange={(e) => form.patch({ body: e.target.value })} error={form.problem("body")} {...room(body, shape.body.maxLength)} />
    </Shell>
  );
}
