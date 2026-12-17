"use client";

import { useRef, useState } from "react";
import { type DraftVariant, draftLabel, type ProductDraft } from "@/app/admin/(app)/products/schema";
import { Button } from "@/components/ui/button";
import { cx } from "@/components/ui/cx";
import { Field, Switch } from "@/components/ui/field";
import { CloseIcon } from "@/components/ui/icons";
import { plural } from "@/lib/format";
import { Choice } from "./product-choice";

export type OptionsView = "price" | "size";
/** Focuses what `find` returns once React has drawn the change, such as the next row after one is removed. */
export const focusSoon = (find: () => Element | null | undefined) => requestAnimationFrame(() => (find() as HTMLElement | null | undefined)?.focus());
type Update = (change: (draft: ProductDraft) => ProductDraft) => void;

const same = (a: string[], b: string[]) => a.every((x, i) => x === b[i]);
const unique = (list: string[]) => [...new Set(list)];
const valuesOf = (variants: DraftVariant[], k: number) => unique(variants.filter((v) => v.active).map((v) => v.values[k]).filter(Boolean));
/** Rows that were never saved can simply go. Saved ones are switched off, so past orders and counts stay intact. */
const takeDown = (variants: DraftVariant[], match: (v: DraftVariant, i: number) => boolean) =>
  variants.flatMap((v, i) => (!match(v, i) ? v : v.id ? { ...v, active: false } : []));

/** "Multilayer zirconia disc", A1, 12 mm -> "MZD-A1-12MM" */
function suggestSku(name: string, values: string[], taken: string[]) {
  const code = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const base = [name.split(/\s+/).map((w) => code(w)[0]).join("") || "ITEM", ...values.map(code)].filter(Boolean).join("-").slice(0, 50);
  let sku = base;
  for (let n = 2; taken.includes(sku); n++) sku = `${base}-${n}`;
  return sku;
}

let added = 0;
/** Adds a row per combination, copying price, size and low-stock level from the closest existing row. */
function withCombos(d: ProductDraft, combos: string[][]): ProductDraft {
  const variants = [...d.variants];
  for (const values of combos) {
    const at = variants.findIndex((v) => same(values, v.values));
    if (at >= 0) { variants[at] = { ...variants[at], active: true }; continue; }
    const score = (v: DraftVariant) => v.values.filter((x, i) => x === values[i]).length;
    const closest = d.variants.filter((v) => v.active).reduce((a, b) => (score(b) > score(a) ? b : a));
    variants.push({ ...closest, key: `new-${++added}`, id: null, values, stock: "0", sku: suggestSku(d.name, values, variants.map((v) => v.sku)) });
  }
  return { ...d, variants };
}

function missingCombos(d: ProductDraft) {
  const all = d.optionNames.reduce<string[][]>((rows, _, k) => rows.flatMap((r) => valuesOf(d.variants, k).map((v) => [...r, v])), [[]]);
  return d.optionNames.length ? all.filter((c) => !d.variants.some((v) => same(c, v.values))) : [];
}

export function ProductOptions({ draft: d, counts, errors, update, view, onView }: {
  draft: ProductDraft; counts: Record<number, number>; errors: Record<string, string>; update: Update; view: OptionsView; onView: (view: OptionsView) => void;
}) {
  const missing = missingCombos(d);
  const box = useRef<HTMLDivElement>(null);
  return (
    <>
      <div ref={box} className="grid gap-5 p-5">
        {d.optionNames.map((name, k) => (
          <OptionEditor key={k} name={name} values={valuesOf(d.variants, k)} error={errors[`optionNames.${k}`]}
            onName={(text) => update((x) => ({ ...x, optionNames: x.optionNames.map((n, i) => (i === k ? text : n)) }))}
            onRemove={() => {
              focusSoon(() => {
                const names = box.current?.querySelectorAll("[data-option-name]");
                return names?.length ? names[Math.min(k, names.length - 1)] : box.current?.querySelector("[data-add-option]");
              });
              update((x) => {
              const variants = x.variants.map((v) => ({ ...v, values: v.values.filter((_, i) => i !== k) }));
              const isRepeat = (v: DraftVariant, i: number) => v.active && variants.findIndex((o) => o.active && same(o.values, v.values)) !== i;
              return { ...x, optionNames: x.optionNames.filter((_, i) => i !== k), variants: takeDown(variants, isRepeat) };
              });
            }}
            onAdd={(value) => update((x) => {
              const on = x.variants.filter((v) => v.active);
              const withValue = (v: DraftVariant) => v.values.map((old, i) => (i === k ? value : old));
              // The first value of a new option belongs to the rows that are already there.
              if (on.some((v) => !v.values[k])) {
                const taken = x.variants.map((v) => v.sku);
                // A suggested SKU grows with the new value. One the owner typed or saved stays.
                const sku = (v: DraftVariant) => (!v.sku || (!v.id && v.sku === suggestSku(x.name, v.values, [])) ? suggestSku(x.name, withValue(v), taken) : v.sku);
                return { ...x, variants: x.variants.map((v) => (v.active && !v.values[k] ? { ...v, values: withValue(v), sku: sku(v) } : v)) };
              }
              return withCombos(x, unique(on.map((v) => JSON.stringify(withValue(v)))).map((c) => JSON.parse(c)));
            })}
            onRename={(from, to) => update((x) => ({ ...x, variants: x.variants.map((v) => (v.values[k] === from ? { ...v, values: v.values.map((old, i) => (i === k ? to : old)) } : v)) }))}
            onDrop={(value) => update((x) => ({ ...x, variants: takeDown(x.variants, (v) => v.values[k] === value) }))}
          />
        ))}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          {d.optionNames.length < 3 && (
            <Button variant="secondary" data-add-option onClick={() => update((x) => ({ ...x, optionNames: [...x.optionNames, ""], variants: x.variants.map((v) => ({ ...v, values: [...v.values, ""] })) }))}>
              {d.optionNames.length ? "Add another option" : "Add an option"}
            </Button>
          )}
          {!d.optionNames.length && <p className="max-w-[46ch] text-sm text-muted">Use options when customers choose between versions, such as Shade or Height. Each version gets its own price and count.</p>}
          {missing.length > 0 && <Button variant="secondary" onClick={() => update((x) => withCombos(x, missingCombos(x)))}>Add {plural(missing.length, "missing combination")}</Button>}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-t border-line p-5">
        <Choice label="Columns" options={[["price", "Price and stock"], ["size", "Weight and size"]]} value={view} onChange={onView} />
        {view === "size" && <p className="max-w-[52ch] text-sm text-muted">Weigh and measure the packed box. FedEx prices will need all four numbers once shipping is connected. You can leave them blank for now.</p>}
      </div>
      {errors.variants && <p role="alert" className="px-5 pb-5 text-bad">{errors.variants}</p>}
      <VariantRows draft={d} counts={counts} errors={errors} update={update} view={view} />
    </>
  );
}

function OptionEditor({ name, values, error, onName, onRemove, onAdd, onRename, onDrop }: {
  name: string; values: string[]; error?: string; onName: (name: string) => void; onRemove: () => void; onAdd: (value: string) => void;
  onRename: (from: string, to: string) => void; onDrop: (value: string) => void;
}) {
  const [fresh, setFresh] = useState("");
  const [problem, setProblem] = useState("");
  const freshInput = useRef<HTMLInputElement>(null);
  const what = name || "option";
  const add = () => {
    const value = fresh.trim();
    if (!value) return;
    if (values.some((v) => v.toLowerCase() === value.toLowerCase())) return setProblem(`${value} is already there.`);
    setProblem("");
    onAdd(value);
    setFresh("");
  };
  return (
    <div className="grid gap-x-6 gap-y-4 border-b border-line pb-5 md:grid-cols-[13rem_minmax(0,1fr)]">
      <div>
        <Field label="Option name" data-option-name placeholder="Shade" maxLength={30} value={name} error={error} onChange={(e) => onName(e.target.value)} />
        <button type="button" onClick={onRemove} className="min-h-11 text-sm text-muted underline-offset-4 hover:text-bad hover:underline">Remove this option</button>
      </div>
      <div>
        <p className="mb-1.5 font-medium">Choices</p>
        <div className="flex flex-wrap items-start gap-2">
          {values.map((value) => (
            <div key={value} className="relative">
              <input className={cx("input", values.length > 1 && "pr-11")} style={{ width: `${Math.max(value.length, 3) + 6}ch` }} defaultValue={value} maxLength={60} aria-label={`Rename ${value}`}
                onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
                onBlur={(e) => {
                  const to = e.target.value.trim();
                  setProblem("");
                  if (to === value) return;
                  if (to && !values.includes(to)) return onRename(value, to);
                  e.target.value = value;
                  setProblem(to ? `${to} is already there.` : "A choice needs a name. Use the cross to remove it.");
                }} />
              {values.length > 1 && <button type="button" onClick={() => { onDrop(value); freshInput.current?.focus(); }} aria-label={`Remove ${value}`} className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-lg text-muted hover:text-bad"><CloseIcon /></button>}
            </div>
          ))}
          <div className="flex gap-2">
            {/* A choice typed but not added would be lost on save, so leaving the box adds it too. */}
            <input ref={freshInput} className="input w-36" value={fresh} maxLength={60} placeholder="New choice" aria-label={`New choice for ${what}`} onChange={(e) => setFresh(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} onBlur={add} />
            {/* Stays enabled and keeps focus in the box, so adding on the way out never strands focus on a disabled button. */}
            <Button variant="secondary" onMouseDown={(e) => e.preventDefault()} onClick={() => { add(); freshInput.current?.focus(); }}>Add</Button>
          </div>
        </div>
        <p role="alert" className="mt-1.5 text-sm text-bad empty:hidden">{problem}</p>
      </div>
    </div>
  );
}

type TextField = "sku" | "price" | "stock" | "lowStockAt" | "weight" | "length" | "width" | "height";
const FIELDS: Record<OptionsView, { key: TextField; label: string; mode: "text" | "decimal" | "numeric"; all?: boolean }[]> = {
  price: [
    { key: "sku", label: "SKU", mode: "text" }, { key: "price", label: "Price", mode: "decimal", all: true },
    { key: "stock", label: "In stock", mode: "numeric" }, { key: "lowStockAt", label: "Low stock at", mode: "numeric", all: true },
  ],
  size: [
    { key: "weight", label: "Weight (lb)", mode: "decimal", all: true }, { key: "length", label: "Length (in)", mode: "decimal", all: true },
    { key: "width", label: "Width (in)", mode: "decimal", all: true }, { key: "height", label: "Height (in)", mode: "decimal", all: true },
  ],
};
const PLAIN_COLUMNS: Record<OptionsView, string> = { price: "xl:grid-cols-[minmax(0,1fr)_9rem_8rem_8rem]", size: "xl:grid-cols-4" };
const COLUMNS: Record<OptionsView, string> = {
  price: "xl:grid-cols-[minmax(7rem,1fr)_minmax(10rem,1.5fr)_8rem_6.5rem_6.5rem_4rem]",
  size: "xl:grid-cols-[minmax(7rem,1fr)_repeat(4,minmax(6rem,1fr))_4rem]",
};

function VariantRows({ draft: d, counts, errors, update, view }: { draft: ProductDraft; counts: Record<number, number>; errors: Record<string, string>; update: Update; view: OptionsView }) {
  const fields = FIELDS[view];
  const many = d.variants.length > 1;
  const named = many || d.optionNames.length > 0;
  const row = cx("grid grid-cols-2 gap-x-3 gap-y-3 border-t border-line px-5 py-4 xl:items-start xl:gap-x-4 xl:py-2.5", (named ? COLUMNS : PLAIN_COLUMNS)[view]);
  const rows = useRef<HTMLDivElement>(null);
  const edit = (key: string, change: Partial<DraftVariant>) => update((x) => ({ ...x, variants: x.variants.map((v) => (v.key === key ? { ...v, ...change } : v)) }));

  return (
    <>
      <div className={cx(row, "max-xl:hidden text-sm font-medium text-muted")} aria-hidden="true">
        {named && <span>{d.optionNames.filter(Boolean).join(" / ") || "Version"}</span>}{fields.map((f) => <span key={f.key}>{f.label}</span>)}{many && <span>Visible</span>}
      </div>
      {d.variants.filter((v) => v.active).length > 1 && (
        <div className={cx(row, "bg-paper/60")}>
          <p className="col-span-2 font-medium xl:col-span-1 xl:pt-2.5">Change all at once</p>
          {fields.map((f) => f.all ? (
            <Field key={f.key} label={f.label} aria-label={`${f.label}, every option`} className="xl:[&_label]:sr-only" inputMode={f.mode} placeholder="All"
              onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
              onBlur={(e) => {
                const value = e.target.value.trim();
                e.target.value = "";
                if (value) update((x) => ({ ...x, variants: x.variants.map((v) => (v.active ? { ...v, [f.key]: value } : v)) }));
              }} />
          ) : <span key={f.key} className="max-xl:hidden" />)}
        </div>
      )}
      <div ref={rows}>
      {d.variants.map((v, i) => {
        const label = draftLabel(v) || (named ? "No choice yet" : "");
        const live = v.id ? String(counts[v.id] ?? 0) : "0";
        return (
          <div key={v.key} className={row} role="group" aria-label={label || "This product"}>
            {named && <p className={cx("self-center font-medium xl:self-start xl:pt-2.5", !v.active && "text-muted")}>{label}{!v.active && <span className="block text-sm font-normal">Hidden</span>}</p>}
            {many && (
              <div className="flex min-h-11 items-center justify-end xl:order-last xl:justify-start">
                {v.id ? <Switch hideLabel label={`${label} visible`} checked={v.active} onChange={(active) => edit(v.key, { active })} />
                  : <button type="button" className="-ml-2 grid size-11 place-items-center rounded-lg text-muted hover:text-bad" aria-label={`Remove ${label}`}
                      onClick={() => {
                        focusSoon(() => {
                          const left = rows.current?.querySelectorAll("[role=group]") ?? [];
                          return left[Math.min(i, left.length - 1)]?.querySelector("button, input");
                        });
                        update((x) => ({ ...x, variants: x.variants.filter((o) => o.key !== v.key) }));
                      }}><CloseIcon /></button>}
              </div>
            )}
            {fields.map((f) => (
              <Field key={f.key} label={f.label} className="xl:[&_label]:sr-only" inputClassName={f.key === "sku" ? undefined : "tabular-nums"} inputMode={f.mode} autoComplete="off"
                error={errors[`variants.${i}.${f.key}`]}
                value={f.key === "stock" ? v.stock ?? live : v[f.key]!}
                // Null keeps an untouched count untouched, even if an order changes it while this page is open.
                onChange={(e) => edit(v.key, { [f.key]: f.key === "stock" && v.id && e.target.value === live ? null : e.target.value })} />
            ))}
          </div>
        );
      })}
      </div>
    </>
  );
}
