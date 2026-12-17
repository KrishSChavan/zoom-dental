"use client";

import { AnimatePresence, motion } from "motion/react";
import { useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Select, Switch } from "@/components/ui/field";
import type { CatalogProduct } from "@/lib/catalog";
import { plural } from "@/lib/format";
import { ProductTile } from "./product-tile";

type Choice = { slug: string; name: string };
type Filters = { category: string; brand: string; stock: boolean };
type Change = (key: "q" | "category" | "brand" | "stock" | "sort", value: string) => void;

const SORTS: Record<string, { name: string; by?: (a: CatalogProduct, b: CatalogProduct) => number }> = {
  featured: { name: "Featured" },
  "price-low": { name: "Price, low to high", by: (a, b) => (a.priceFrom ?? 0) - (b.priceFrom ?? 0) },
  "price-high": { name: "Price, high to low", by: (a, b) => (b.priceFrom ?? 0) - (a.priceFrom ?? 0) },
  name: { name: "Name", by: (a, b) => a.name.localeCompare(b.name) },
};

const searchText = (p: CatalogProduct) =>
  [p.name, p.tagline, p.description, p.category.name, p.brand?.name, ...p.variants.flatMap((v) => [v.sku, ...Object.values(v.options)])].join(" ").toLowerCase();

function Choices({ legend, all, options, value, onChange }: { legend: string; all: string; options: Choice[]; value: string; onChange: (slug: string) => void }) {
  const name = useId();
  return (
    <fieldset>
      <legend className="mb-1 font-medium">{legend}</legend>
      {[{ slug: "", name: all }, ...options].map((o) => (
        <label key={o.slug} className="flex min-h-11 cursor-pointer items-center gap-3 hover:text-blue lg:min-h-9">
          <input type="radio" name={name} checked={value === o.slug} onChange={() => onChange(o.slug)} className="size-4 accent-blue" />{o.name}
        </label>
      ))}
    </fieldset>
  );
}

function FilterPanel({ categories, brands, filters, change }: { categories: Choice[]; brands: Choice[]; filters: Filters; change: Change }) {
  return (
    <div className="grid gap-7">
      <Choices legend="Category" all="All supplies" options={categories} value={filters.category} onChange={(v) => change("category", v)} />
      <Choices legend="Brand" all="All brands" options={brands} value={filters.brand} onChange={(v) => change("brand", v)} />
      <Switch label="In stock only" checked={filters.stock} onChange={(on) => change("stock", on ? "in" : "")} />
    </div>
  );
}

export function ShopBrowser({ products, categories }: { products: CatalogProduct[]; categories: Choice[] }) {
  const url = useSearchParams().toString();
  // The router reports a new address a moment late, so show the choice right away.
  const [query, setQuery] = useState({ url, now: url });
  if (query.url !== url) setQuery({ url, now: url });
  const params = new URLSearchParams(query.now);
  const search = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);

  const brands = [...new Map(products.flatMap((p) => (p.brand ? [[p.brand.slug, p.brand]] : []))).values()].sort((a, b) => a.name.localeCompare(b.name));
  const known = (key: string, list: Choice[]) => list.find((c) => c.slug === params.get(key))?.slug ?? "";
  const filters: Filters = { category: known("category", categories), brand: known("brand", brands), stock: params.get("stock") === "in" };
  const q = params.get("q") ?? "";
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const sort = Object.hasOwn(SORTS, params.get("sort") ?? "") ? params.get("sort")! : "featured";

  const shown = products.filter((p) =>
    (!filters.category || p.category.slug === filters.category)
    && (!filters.brand || p.brand?.slug === filters.brand)
    && (!filters.stock || p.inStock)
    && words.every((w) => searchText(p).includes(w)));
  if (SORTS[sort].by) shown.sort(SORTS[sort].by);

  const active = [filters.category, filters.brand, filters.stock].filter(Boolean).length;

  /** Filters live in the address, so links and the back button work. */
  function go(next: URLSearchParams, how: "pushState" | "replaceState" = "pushState") {
    setQuery((s) => ({ ...s, now: next.toString() }));
    history[how](null, "", next.size ? `?${next}` : location.pathname);
  }
  const change: Change = (key, value) => {
    const next = new URLSearchParams(location.search);
    // Typing updates one history entry instead of adding one per letter.
    const typing = key === "q" && next.has("q") && value;
    if (value) next.set(key, value); else next.delete(key);
    go(next, typing ? "replaceState" : "pushState");
  };
  const clear = () => go(new URLSearchParams(sort === "featured" ? "" : { sort }));

  // Back, forward and "Clear filters" change the address, so copy it to the box. The address
  // bar is ahead of `url` while someone types fast, so read it directly.
  useEffect(() => {
    const now = new URLSearchParams(location.search).get("q") ?? "";
    if (search.current && search.current.value !== now) search.current.value = now;
  }, [url]);

  return (
    <div className="mt-10 grid gap-x-12 gap-y-8 lg:grid-cols-[14rem_1fr]">
      <div className="flex flex-wrap items-end gap-3 lg:col-span-2">
        <Field ref={search} type="search" label="Search supplies" placeholder="Name, shade or SKU" defaultValue={q} onChange={(e) => change("q", e.target.value)} autoComplete="off" className="w-full sm:w-auto sm:flex-1" />
        <Select label="Sort by" value={sort} onChange={(e) => change("sort", e.target.value === "featured" ? "" : e.target.value)} className="flex-1 sm:max-w-56">
          {Object.entries(SORTS).map(([id, s]) => <option key={id} value={id}>{s.name}</option>)}
        </Select>
        <Button variant="secondary" className="lg:hidden" onClick={() => setOpen(true)}>Filters{active > 0 && ` (${active})`}</Button>
      </div>

      <aside aria-label="Filters" className="hidden lg:sticky lg:top-28 lg:block lg:self-start"><FilterPanel categories={categories} brands={brands} filters={filters} change={change} /></aside>
      <Dialog side="right" open={open} onClose={() => setOpen(false)} title="Filters" footer={
        <div className="flex flex-wrap gap-3">
          {active > 0 && <Button variant="secondary" onClick={clear}>Clear filters</Button>}
          <Button className="flex-1" onClick={() => setOpen(false)}>Show {plural(shown.length, "result")}</Button>
        </div>
      }><FilterPanel categories={categories} brands={brands} filters={filters} change={change} /></Dialog>

      <div>
        <div className="mb-5 flex items-center justify-between gap-4 border-b border-line pb-2">
          <h2 className="flex min-h-11 items-center font-normal text-muted"><span role="status">{plural(shown.length, "result")}</span></h2>
          {shown.length > 0 && (active > 0 || q) && <button type="button" onClick={clear} className="min-h-11 font-medium text-blue underline underline-offset-4">Clear filters</button>}
        </div>
        {shown.length === 0 && (products.length ? (
          <div className="py-10">
            <p className="text-title">No supplies match</p>
            <p className="mt-3 mb-7 max-w-[30rem] text-lg text-muted">Check the spelling, try a shorter word, or clear the filters to see everything.</p>
            <Button onClick={clear}>Clear filters</Button>
          </div>
        ) : <p className="py-10 text-lg">No supplies are listed yet. Call us and we will take your order by phone.</p>)}
        <ul className="relative grid grid-cols-2 gap-x-5 gap-y-12 md:grid-cols-3">
          <AnimatePresence initial={false} mode="popLayout">
            {shown.map((p) => (
              <motion.li key={p.id} layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><ProductTile product={p} /></motion.li>
            ))}
          </AnimatePresence>
        </ul>
      </div>
    </div>
  );
}
