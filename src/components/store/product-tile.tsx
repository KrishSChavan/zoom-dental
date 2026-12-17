"use client";

import Link from "next/link";
import { ViewTransition } from "react";
import { ProductPicture } from "@/components/art";
import { Button } from "@/components/ui/button";
import type { CatalogProduct } from "@/lib/catalog";
import { priceText } from "@/lib/format";
import { useCart } from "./cart-context";

/** Shop grid tile. One-option items can be added straight from the grid. */
export function ProductTile({ product: p }: { product: CatalogProduct }) {
  const { add, busy } = useCart();
  const only = p.variants.length === 1 ? p.variants[0] : null;
  return (
    <article className="group relative flex flex-col">
      <div className="aspect-square overflow-hidden rounded-xl bg-tint/60 p-[12%] transition-colors duration-300 group-hover:bg-tint">
        <ViewTransition name={`product-${p.id}`} share="auto" default="none">
          <div className="size-full transition-transform duration-500 ease-out group-hover:scale-[1.04]"><ProductPicture product={p} className="size-full" /></div>
        </ViewTransition>
      </div>
      <div className="mt-4 flex flex-1 flex-col">
        <h3 className="text-[1.0625rem] font-medium"><Link href={p.href} className="after:absolute after:inset-0 after:rounded-xl">{p.name}</Link></h3>
        <p className="text-muted">{p.tagline}</p>
        <div className="mt-3 flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-2 pt-1">
          <span className="tabular-nums">{priceText(p)}</span>
          {!p.inStock ? <span className="text-sm text-bad">Out of stock</span>
            : only ? <Button size="sm" variant="secondary" className="relative z-10" busy={busy} onClick={() => add(only.id)} aria-label={`Add ${p.name} to cart`}>Add to cart</Button>
            : <span className="text-sm text-muted" aria-hidden="true">Choose options</span>}
        </div>
      </div>
    </article>
  );
}
