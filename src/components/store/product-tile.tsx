"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState, ViewTransition } from "react";
import { ProductPicture } from "@/components/art";
import { cx } from "@/components/ui/cx";
import { BagIcon, MinusIcon, MoreIcon, PlusIcon, TrashIcon } from "@/components/ui/icons";
import { RollingNumber } from "@/components/ui/rolling-number";
import type { CatalogProduct } from "@/lib/catalog";
import { priceText } from "@/lib/format";
import { useCart } from "./cart-context";

/** Sits on the photo: a white square with a dark edge, so it shows on any picture. */
const corner = "absolute right-2 bottom-2 z-10 grid size-11 place-items-center rounded-lg border border-ink bg-white text-ink transition hover:bg-tint active:scale-95";

// Solid blue, so what is already in the cart stands out while scrolling past.
const pill = "absolute bottom-2 z-10 flex h-11 items-center rounded-full bg-blue font-semibold text-white shadow-float";
const stepper = "grid size-11 place-items-center rounded-full transition-colors hover:bg-blue-deep focus-visible:outline-white focus-visible:-outline-offset-4 aria-disabled:opacity-40 aria-disabled:hover:bg-transparent";

/**
 * The cart control on a one-option item. A cart button until the item is in the cart. Adding fades a
 * pill up over it, to add or remove more without opening the cart. Taking the last one out fades the
 * pill back down and leaves the cart button.
 */
function CartControl({ name, variantId }: { name: string; variantId: number }) {
  const { cart, add, setQuantity, busy } = useCart();
  const line = cart?.lines.find((l) => l.variantId === variantId);
  const quantity = line?.quantity ?? 0;
  const [touched, setTouched] = useState(false); // changed here, so animate and announce; not on page load
  const showPill = quantity > 0;

  // Swapping the button and the pill removes the focused element, so hand focus to its replacement.
  const addButton = useRef<HTMLButtonElement>(null);
  const moreButton = useRef<HTMLButtonElement>(null);
  const pillBox = useRef<HTMLDivElement>(null);
  const refocus = useRef(false);
  useEffect(() => {
    const at = document.activeElement;
    // Whichever control is on its way out is still on the page, and still counts as lost focus.
    const leaving = showPill ? at === addButton.current : pillBox.current?.contains(at);
    if (!refocus.current || (at && at !== document.body && !leaving)) return;
    refocus.current = false;
    (showPill ? moreButton : addButton).current?.focus({ preventScroll: true });
  }, [showPill]);

  async function click() {
    if (busy) return;
    refocus.current = document.activeElement === addButton.current;
    setTouched(true);
    await add(variantId, 1, { quiet: true });
  }
  const step = (n: number) => {
    // Not blocked while saving, so quick clicks all count. The server takes them in order.
    const off = n > (line?.stock ?? 0) && n > quantity;
    return {
      "aria-disabled": off || undefined,
      onClick: (e: React.MouseEvent) => {
        if (off) return;
        refocus.current = document.activeElement === e.currentTarget;
        setTouched(true);
        setQuantity(variantId, n);
      },
    };
  };

  return (
    // Covers the photo and clips to it, so nothing slides past its edge. Clicks pass through.
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden rounded-xl *:pointer-events-auto">
      {/* Cross-fades with the pill, over the same quarter second. While busy it stays focusable (aria-disabled). */}
      <button ref={addButton} type="button" className={cx(corner, "duration-250", showPill ? "opacity-0 ease-[cubic-bezier(0,0,0.58,1)]" : "ease-[cubic-bezier(0.42,0,1,1)]")} tabIndex={showPill ? -1 : undefined} aria-hidden={showPill || undefined}
        aria-disabled={busy || undefined} aria-busy={busy} onClick={click} aria-label={`Add ${name} to cart`} title="Add to cart">
        <BagIcon />
      </button>
      <AnimatePresence>
        {showPill && (
          <motion.div key="pill" ref={pillBox} role="group" aria-label={`${name} in cart`} className={cx(pill, "right-2")}
            initial={touched ? { y: 16, opacity: 0 } : false} animate={{ y: 0, opacity: 1, transition: { duration: 0.25, ease: "easeOut" } }}
            exit={{ y: 16, opacity: 0, pointerEvents: "none", transition: { duration: 0.25, ease: "easeIn" } }}>
            {quantity === 1
              ? <button type="button" className={stepper} aria-label={`Remove ${name} from cart`} title="Remove" {...step(0)}><TrashIcon /></button>
              : <button type="button" className={stepper} aria-label={`One fewer ${name}`} {...step(quantity - 1)}><MinusIcon /></button>}
            <RollingNumber value={quantity} className="h-6 min-w-6 text-base" />
            <button ref={moreButton} type="button" className={stepper} aria-label={`One more ${name}`} {...step(quantity + 1)}><PlusIcon /></button>
          </motion.div>
        )}
      </AnimatePresence>
      <span role="status" className="sr-only">{touched && quantity > 0 && `${quantity} of ${name} in cart`}</span>
    </div>
  );
}

/** Shop grid tile. One-option items can be added straight from the grid. */
export function ProductTile({ product: p }: { product: CatalogProduct }) {
  const only = p.variants.length === 1 ? p.variants[0] : null;
  const { cart, setOpen } = useCart();
  const inCart = cart?.lines.reduce((n, l) => (p.variants.some((v) => v.id === l.variantId) ? n + l.quantity : n), 0) ?? 0;
  return (
    <article className="group relative flex flex-col">
      <div className="relative">
        <div className="aspect-square overflow-hidden rounded-xl bg-tint/60 p-[12%] transition-colors duration-300 group-hover:bg-tint">
          <ViewTransition name={`product-${p.id}`} share="auto" default="none">
            <div className="size-full transition-transform duration-500 ease-out group-hover:scale-[1.04]"><ProductPicture product={p} className="size-full" /></div>
          </ViewTransition>
        </div>
        {only ? (p.inStock || inCart > 0) && <CartControl name={p.name} variantId={only.id} />
          : (
            <>
              {/* Several options can be in the cart at once, so the cart is where they are changed. */}
              {inCart > 0 && (
                <button type="button" className={cx(pill, "left-2 px-3.5 text-sm whitespace-nowrap hover:bg-blue-deep")} onClick={() => setOpen(true)} aria-label={`${inCart} of ${p.name} in cart. Open cart`}>{inCart} in cart</button>
              )}
              {/* The name already links to the item for keyboard and screen reader users. */}
              {p.inStock && <Link href={p.href} className={corner} tabIndex={-1} aria-hidden="true" title="Choose options"><MoreIcon /></Link>}
            </>
          )}
      </div>
      {/* On narrow cards a price range wraps, so the name keeps enough room beside it. */}
      <div className="@container mt-4">
        <div className="flex items-start justify-between gap-3 @max-[15rem]:gap-2 @max-[15rem]:text-sm">
          <div className="min-w-0">
            <h3 className="text-[1.0625rem] font-medium wrap-break-word @max-[15rem]:text-[0.9375rem]"><Link href={p.href} className="after:absolute after:inset-0 after:rounded-xl">{p.name}</Link></h3>
            <p className="text-muted">{p.tagline}</p>
            {!p.inStock && <p className="mt-1 text-sm text-bad">Out of stock</p>}
          </div>
          <span className="shrink-0 text-right tabular-nums @max-[15rem]:max-w-14">{priceText(p)}</span>
        </div>
      </div>
    </article>
  );
}
