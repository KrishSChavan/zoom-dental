"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { ProductPicture } from "@/components/art";
import { Button } from "@/components/ui/button";
import { cx } from "@/components/ui/cx";
import { Dialog } from "@/components/ui/dialog";
import { MinusIcon, PlusIcon } from "@/components/ui/icons";
import type { CartLine } from "@/lib/cart";
import { money } from "@/lib/format";
import { useCart } from "./cart-context";

export function Quantity({ value, max, onChange, label, disabled }: { value: number; max: number; onChange: (n: number) => void; label: string; disabled?: boolean }) {
  // aria-disabled, not disabled, so a button that reaches a limit or waits keeps keyboard focus.
  const b = "grid size-11 place-items-center rounded-lg transition-colors hover:bg-ink/8 aria-disabled:cursor-default aria-disabled:opacity-30 aria-disabled:hover:bg-transparent";
  const step = (n: number) => {
    const off = disabled || n < 1 || n > max;
    return { "aria-disabled": off || undefined, onClick: () => { if (!off) onChange(n); } };
  };
  return (
    <div role="group" aria-label={label} className="inline-flex items-center rounded-lg border border-ink/20 bg-white/70">
      <button type="button" className={b} aria-label="One fewer" {...step(value - 1)}><MinusIcon /></button>
      <span className="min-w-8 text-center tabular-nums" aria-live="polite">{value}</span>
      <button type="button" className={b} aria-label="One more" {...step(value + 1)}><PlusIcon /></button>
    </div>
  );
}

function Line({ line, onRemove }: { line: CartLine; onRemove: () => void }) {
  const { setQuantity, busy, setOpen } = useCart();
  return (
    <motion.li layout exit={{ opacity: 0, x: 40 }} className="flex gap-4 border-b border-ink/10 py-5 first:pt-0">
      <Link href={line.href} onClick={() => setOpen(false)} className="size-20 shrink-0 rounded-lg bg-tint/70 p-1.5" tabIndex={-1} aria-hidden="true"><ProductPicture product={line} className="size-full" /></Link>
      <div className="min-w-0 flex-1">
        <div className="flex justify-between gap-3">
          <Link href={line.href} onClick={() => setOpen(false)} className="font-medium hover:underline">{line.name}</Link>
          {line.lineCents !== null && <span className="tabular-nums">{money(line.lineCents)}</span>}
        </div>
        {line.option && <p className="text-sm text-muted">{line.option}</p>}
        {line.problem && <p className="mt-1 text-sm text-bad">{line.problem}</p>}
        <div className="mt-3 flex min-h-11 items-center justify-between">
          {/* No price means it is no longer sold, so the only thing left to do is remove it. */}
          {line.lineCents === null
            ? <span className="text-sm text-muted">Quantity {line.quantity}</span>
            : <Quantity value={line.quantity} max={line.stock} disabled={busy} label={`Quantity of ${line.name}`} onChange={(n) => setQuantity(line.variantId, n)} />}
          <button type="button" data-remove={line.variantId} aria-disabled={busy || undefined} onClick={() => !busy && onRemove()}
            aria-label={`Remove ${line.name}`} className="min-h-11 px-2 text-sm text-muted underline underline-offset-4 hover:text-ink aria-disabled:cursor-default aria-disabled:opacity-50">Remove</button>
        </div>
      </div>
    </motion.li>
  );
}

// Remove takes away the focused button, so focus moves to the next line, or to the empty cart's link.
let emptied = false;
const markEmptied = (on: boolean) => { emptied = on; };
export const focusIfEmptied = (el: HTMLElement | null) => {
  // The cart page and the drawer can both show the empty state; only the one not behind the open drawer takes focus.
  if (el && emptied) { el.focus(); emptied = document.activeElement !== el; }
};

export function CartLines() {
  const { cart, setQuantity } = useCart();
  const list = useRef<HTMLUListElement>(null);
  const removing = useRef<{ id: number; next: number } | null>(null);
  useEffect(() => {
    const r = removing.current;
    if (!r || cart?.lines.some((l) => l.variantId === r.id)) return;
    removing.current = null;
    list.current?.querySelector<HTMLElement>(`[data-remove="${r.next}"]`)?.focus();
  }, [cart]);
  const remove = (i: number) => {
    const lines = cart!.lines, next = lines[i + 1] ?? lines[i - 1];
    removing.current = next ? { id: lines[i].variantId, next: next.variantId } : null;
    markEmptied(!next);
    setQuantity(lines[i].variantId, 0);
  };
  return <ul ref={list} className="overflow-x-clip"><AnimatePresence initial={false} mode="popLayout">{cart?.lines.map((l, i) => <Line key={l.variantId} line={l} onRemove={() => remove(i)} />)}</AnimatePresence></ul>;
}

export function FulfillmentChoice() {
  const { cart, setFulfillment } = useCart();
  const group = useId();
  const options = [
    { id: "pickup", name: "Pick up in Miami", note: "Free" },
    { id: "ship", name: "Ship to me", note: "Priced at checkout" },
  ] as const;
  return (
    <fieldset>
      <legend className="mb-2 font-medium">How would you like to get it?</legend>
      <div className="grid gap-2">
        {options.map((o) => {
          const on = cart?.fulfillment === o.id;
          return (
            <label key={o.id} className={cx("flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border px-4 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-blue", on ? "border-blue bg-white" : "border-ink/20 hover:border-ink/50")}>
              <input type="radio" name={group} checked={on} onChange={() => setFulfillment(o.id)} className="size-4 accent-blue" />
              <span className="flex-1">{o.name}</span><span className="text-sm text-muted">{o.note}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Checkout is deliberately not connected yet. See PLAN.md, phase 3. */
export function CheckoutSummary({ phone }: { phone: string }) {
  const { cart } = useCart();
  const [told, setTold] = useState(false);
  if (!cart) return null;
  return (
    <div className="grid gap-4">
      <div className="flex items-baseline justify-between text-lg"><span>Subtotal</span><span className="font-medium tabular-nums">{money(cart.subtotalCents)}</span></div>
      <Button size="lg" disabled={cart.hasProblem} onClick={() => setTold(true)}>Check out</Button>
      <p className="text-sm text-muted" role="status">
        {cart.hasProblem ? "Fix the items marked above to continue."
          : told ? <>Online checkout is coming soon. Your cart is saved. To order today, call <a className="whitespace-nowrap text-blue underline underline-offset-4" href={`tel:${phone.replace(/[^\d+]/g, "")}`}>{phone}</a> and mention cart {cart.id}.</>
          : "Tax and shipping are worked out at checkout."}
      </p>
    </div>
  );
}

export function CartDrawer({ phone }: { phone: string }) {
  const { cart, open, setOpen } = useCart();
  const empty = !cart?.lines.length;
  return (
    <Dialog side="right" open={open} onClose={() => setOpen(false)} title="Your cart"
      footer={empty ? undefined : <CheckoutSummary phone={phone} />}>
      {empty ? (
        <div className="grid justify-items-start gap-4">
          <p>Nothing here yet.</p>
          <Link ref={focusIfEmptied} href="/shop" onClick={() => setOpen(false)} className="font-medium text-blue underline underline-offset-4">Browse the shop</Link>
        </div>
      ) : (<><CartLines /><div className="pt-5"><FulfillmentChoice /></div></>)}
    </Dialog>
  );
}
