"use client";

import { useState, ViewTransition } from "react";
import { ProductPicture } from "@/components/art";
import { cx } from "@/components/ui/cx";
import type { CatalogProduct } from "@/lib/catalog";

/** Large picture that grows out of the one on the list page, with thumbnails when there are several photos. */
export function Gallery({ product }: { product: CatalogProduct }) {
  const [picked, setPicked] = useState(0);
  const shown = product.images[picked] ?? product.images[0];
  return (
    <div>
      <div className="aspect-[5/4] rounded-2xl bg-tint/60 p-[7%] lg:aspect-square">
        <ViewTransition name={`product-${product.id}`} share="auto" default="none">
          <div className="size-full"><ProductPicture product={{ ...product, images: shown ? [shown] : [] }} className="size-full" /></div>
        </ViewTransition>
      </div>
      {product.images.length > 1 && (
        <ul className="mt-3 flex flex-wrap gap-3">
          {product.images.map((image, i) => (
            <li key={image.url}>
              <button
                type="button" onClick={() => setPicked(i)} aria-label={`Show photo ${i + 1} of ${product.images.length}`} aria-pressed={image === shown}
                className={cx("size-20 rounded-lg border bg-tint/60 p-1.5 transition-colors", image === shown ? "border-blue" : "border-transparent hover:border-ink/40")}
              >
                <ProductPicture product={{ ...product, images: [{ ...image, alt: "" }] }} className="size-full" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
