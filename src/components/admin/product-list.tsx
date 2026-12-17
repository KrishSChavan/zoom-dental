"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { startTransition, useOptimistic, useState } from "react";
import { setPrice, setVisible } from "@/app/admin/(app)/products/actions";
import { ProductPicture } from "@/components/art";
import { cx } from "@/components/ui/cx";
import { Field, Switch } from "@/components/ui/field";
import { useToast } from "@/components/ui/providers";
import type { ProductRow } from "@/lib/admin-products";
import { money, parseMoney, priceText } from "@/lib/format";
import { Empty, Panel } from "./parts";
import { Choice } from "./product-choice";

const TYPES = [["all", "All"], ["equipment", "Equipment"], ["consumable", "Supplies"]] as const;
const columns = "md:grid-cols-[3.5rem_minmax(0,1fr)_10rem_7rem_3rem]";

export function ProductList({ products }: { products: ProductRow[] }) {
  const params = useSearchParams();
  const type = TYPES.find(([t]) => t === params.get("type"))?.[0] ?? "all";
  const [search, setSearch] = useState(params.get("q") ?? "");
  // Kept in the address so the list looks the same after opening a product and coming back.
  const remember = (q: string, t: string) => window.history.replaceState(null, "", `?${new URLSearchParams({ ...(q && { q }), ...(t !== "all" && { type: t }) })}`);

  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = products.filter((p) => {
    const haystack = `${p.name} ${p.category} ${p.brand ?? ""} ${p.skus}`.toLowerCase();
    return (type === "all" || p.type === type) && words.every((w) => haystack.includes(w));
  });

  return (
    <>
      <div className="mb-5 flex flex-wrap gap-3">
        <Field label="Search products" hideLabel type="search" placeholder="Search by name, brand or SKU" className="min-w-0 grow basis-64" value={search}
          onChange={(e) => { setSearch(e.target.value); remember(e.target.value, type); }} />
        <Choice label="Show" options={TYPES} value={type} onChange={(t) => remember(search, t)} />
      </div>
      <Panel flush>
        {shown.length > 0 && (
          <div className={cx("hidden items-center gap-x-5 border-b border-line px-5 py-3 text-sm font-medium text-muted md:grid", columns)} aria-hidden="true">
            <span className="col-span-2">Product</span><span>Price</span><span>Stock</span><span>Visible</span>
          </div>
        )}
        <ul>{shown.map((p) => <Row key={p.id} product={p} />)}</ul>
        {!shown.length && <Empty>{products.length ? "No products match. Try a shorter search or choose All." : "No products yet. Choose Add product to make the first one."}</Empty>}
      </Panel>
    </>
  );
}

function Row({ product: p }: { product: ProductRow }) {
  const toast = useToast();
  const [visible, showVisible] = useOptimistic(p.visible);
  const toggle = (on: boolean, undoing = false) => startTransition(async () => {
    showVisible(on);
    const r = await setVisible(p.id, on);
    if (!r.ok) toast(r.error, { bad: true });
    else toast(on ? `${p.name} is on the site` : `${p.name} is hidden from the site`, { undo: undoing ? undefined : () => toggle(!on, true) });
  });

  return (
    <li className={cx("grid grid-cols-[3.5rem_minmax(0,1fr)_3rem] items-center gap-x-4 gap-y-2 border-b border-line px-4 py-3 last:border-b-0 md:gap-x-5 md:px-5", columns)}>
      <div className={cx("size-14 rounded-lg bg-tint/60 p-1.5 transition-opacity", !visible && "opacity-45")} aria-hidden="true">
        <ProductPicture product={p} className="size-full" />
      </div>
      <div className="min-w-0">
        <Link href={`/admin/products/${p.id}`} className="inline-block py-0.5 font-medium underline-offset-4 hover:underline">{p.name}</Link>
        <p className="text-sm text-muted">{[p.category, p.brand].filter(Boolean).join(", ")}</p>
      </div>
      <div className="col-span-2 col-start-2 row-start-2 flex flex-wrap items-center gap-x-4 gap-y-1 md:contents">
        <div className="md:col-start-3">
          {p.onlyVariantId ? <PriceInput key={p.onlyVariantId} id={p.onlyVariantId} name={p.name} cents={p.priceFrom!} />
            : <span className="tabular-nums">{priceText(p) ?? "Nothing visible"}</span>}
        </div>
        <div className="tabular-nums">{p.stock} in stock{p.options > 1 && <span className="ml-2 text-sm text-muted md:ml-0 md:block">{p.options} options</span>}</div>
      </div>
      <div className="col-start-3 row-start-1 md:col-start-5">
        <Switch hideLabel label={`Show ${p.name} on the site`} checked={visible} onChange={toggle} />
      </div>
    </li>
  );
}

function PriceInput({ id, name, cents }: { id: number; name: string; cents: number }) {
  const toast = useToast();
  const [typed, setTyped] = useState<string | null>(null);
  const [current, showCurrent] = useOptimistic(cents);
  const [wrong, setWrong] = useState(false);

  const save = (next: number, undoTo?: number) => startTransition(async () => {
    showCurrent(next);
    const r = await setPrice(id, next);
    if (!r.ok) toast(r.error, { bad: true });
    else toast(`${name} is now ${money(next)}`, { undo: undoTo === undefined ? undefined : () => save(undoTo) });
  });
  const finish = () => {
    if (typed === null) return;
    const next = parseMoney(typed);
    setWrong(next === null);
    if (next === null) return toast("Enter a price like 120 or 120.50.", { bad: true });
    setTyped(null);
    if (next !== current) save(next, current);
  };
  return (
    <input className="input tabular-nums max-md:w-32" inputMode="decimal" aria-label={`Price of ${name}`} aria-invalid={wrong || undefined}
      value={typed ?? money(current)} onFocus={(e) => e.target.select()} onChange={(e) => setTyped(e.target.value)} onBlur={finish}
      onKeyDown={(e) => {
        if (e.key === "Enter") finish();
        if (e.key === "Escape") { setTyped(null); setWrong(false); }
      }} />
  );
}
