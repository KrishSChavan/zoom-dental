"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Glass } from "@/components/ui/glass";
import type { CatalogProduct } from "@/lib/catalog";
import { priceText } from "@/lib/format";
import { useCart } from "./cart-context";

const HEADER = 68; // the sticky header hides the button a little before the window edge does

/** The main demo button, and the bar that stands in for it once it has scrolled away. */
export function EquipmentActions({ product }: { product: CatalogProduct }) {
  const { add, busy } = useCart();
  const main = useRef<HTMLDivElement>(null);
  const [bar, setBar] = useState(false);
  const demo = `/demo?product=${product.slug}`;

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setBar(!e.isIntersecting && e.boundingClientRect.top < HEADER), { rootMargin: `-${HEADER}px 0px 0px` });
    io.observe(main.current!);
    return () => io.disconnect();
  }, []);

  return (
    <>
      {/* Room below the footer, so the bar never covers the phone number and hours. */}
      <style>{"body{padding-bottom:9rem}@media(min-width:40rem){body{padding-bottom:6rem}}"}</style>
      <div ref={main}><ButtonLink href={demo} size="lg" className="w-full sm:w-auto">Book a demo</ButtonLink></div>
      <AnimatePresence>
        {bar && (
          // No fade here: glass inside a see-through parent loses its blur.
          <motion.div className="fixed inset-x-4 bottom-4 z-30 mx-auto max-w-3xl" initial={{ y: 160 }} animate={{ y: 0 }} exit={{ y: 160 }}>
            <Glass role="region" aria-label={`Book or buy ${product.name}`} className="flex flex-wrap items-center gap-x-3 gap-y-2 p-3 sm:pl-5">
              <p className="min-w-0 flex-1 truncate text-lg max-sm:basis-full max-sm:px-1 font-medium">{product.name}<span className="ml-3 text-base font-normal text-ink/80 max-sm:hidden">{priceText(product) ?? "Price on request"}</span></p>
              {product.canBuy && (product.variants.length > 1
                ? <ButtonLink href="#buy" variant="secondary" className="max-sm:flex-1">Choose options</ButtonLink>
                : product.inStock && <Button variant="secondary" className="max-sm:flex-1" busy={busy} onClick={() => add(product.variants[0].id)}>Add to cart</Button>)}
              <ButtonLink href={demo} className="max-sm:flex-1">Book a demo</ButtonLink>
            </Glass>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
