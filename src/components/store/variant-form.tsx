"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { cx } from "@/components/ui/cx";
import type { CatalogProduct, CatalogVariant } from "@/lib/catalog";
import { money } from "@/lib/format";
import { useCart } from "./cart-context";
import { Quantity } from "./cart-parts";

const stockText = (n: number) => (n === 0 ? "Out of stock" : n <= 5 ? `Only ${n} left` : `${n} in stock`);

/** Options, price, stock and quantity for anything that can go in the cart. */
export function VariantForm({ product: { name, variants, optionNames }, button = "primary" }: { product: CatalogProduct; button?: "primary" | "secondary" }) {
  const { add, busy } = useCart();
  const group = useId();
  const [variantId, setVariantId] = useState<number | null>(null);
  const [wanted, setWanted] = useState(1);
  const current = variants.find((v) => v.id === variantId) ?? variants.find((v) => v.stock > 0) ?? variants[0];
  const quantity = Math.max(1, Math.min(wanted, current.stock));

  /**
   * The variant a choice leads to. Earlier choices are kept, so a value with no
   * match is disabled. Later choices may move, so every variant can be reached.
   */
  function pick(level: number, value: string): CatalogVariant | undefined {
    const matches = variants.filter((v) => v.options[optionNames[level]] === value
      && optionNames.slice(0, level).every((n) => v.options[n] === current.options[n]));
    return matches.find((v) => optionNames.slice(level + 1).every((n) => v.options[n] === current.options[n]))
      ?? matches.find((v) => v.stock > 0) ?? matches[0];
  }

  const groups = optionNames.map((option, level) => ({
    option,
    values: [...new Set(variants.flatMap((v) => v.options[option] ?? []))].map((value) => ({ value, leadsTo: pick(level, value) })),
  }));

  return (
    <form onSubmit={async (e) => { e.preventDefault(); if (await add(current.id, quantity)) setWanted(1); }}>
      {groups.map(({ option, values }) => (
        <fieldset key={option} className="mb-7">
          <legend className="mb-2.5 font-medium">{option}</legend>
          <div className="flex flex-wrap gap-2">
            {values.map(({ value, leadsTo }) => {
              const out = leadsTo?.stock === 0;
              return (
                <label key={value} className={cx(
                  "grid min-h-11 min-w-14 place-items-center rounded-lg border px-4 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-blue",
                  !leadsTo ? "cursor-not-allowed border-dashed border-ink/20 text-muted opacity-50"
                    : current.options[option] === value ? "cursor-pointer border-blue bg-white ring-1 ring-blue"
                    : "cursor-pointer border-ink/25 bg-white/60 hover:border-ink",
                  out && "text-muted line-through",
                )}>
                  <input type="radio" className="sr-only" name={`${group}${option}`} checked={current.options[option] === value} disabled={!leadsTo} onChange={() => leadsTo && setVariantId(leadsTo.id)} />
                  <span>{value}{out && <span className="sr-only">, out of stock</span>}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}
      {groups.some((g) => g.values.some((v) => v.leadsTo?.stock === 0)) && <p className="-mt-3 mb-6 text-sm text-muted" aria-hidden="true">Crossed out means out of stock.</p>}

      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t border-line pt-5" aria-live="polite">
        {current.priceCents !== null && <p className="text-3xl tracking-tight tabular-nums">{money(current.priceCents)}</p>}
        <p className={cx("font-medium", current.stock === 0 ? "text-bad" : current.stock > 5 && "text-good")}>{stockText(current.stock)}</p>
        <p className="w-full text-sm text-muted">SKU {current.sku}</p>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Quantity value={quantity} max={current.stock} onChange={setWanted} disabled={busy || current.stock === 0} label={`Quantity of ${name}`} />
        <Button type="submit" size="lg" variant={button} busy={busy} disabled={current.stock === 0} className="flex-1">
          {current.stock === 0 ? "Out of stock" : "Add to cart"}
        </Button>
      </div>
    </form>
  );
}
