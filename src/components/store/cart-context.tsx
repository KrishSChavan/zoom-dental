"use client";

import { createContext, use, useCallback, useMemo, useOptimistic, useState, useTransition } from "react";
import { addItem, chooseFulfillment, setItem } from "@/app/(store)/cart-actions";
import { useToast } from "@/components/ui/providers";
import type { CartView } from "@/lib/cart";
import type { Result } from "@/lib/result";

type Ctx = {
  cart: CartView | null; busy: boolean; open: boolean; setOpen: (open: boolean) => void;
  /** Opens the cart afterwards, unless `quiet` because the caller shows its own confirmation. */
  add: (variantId: number, quantity?: number, opts?: { quiet?: boolean }) => Promise<boolean>;
  setQuantity: (variantId: number, quantity: number) => void;
  setFulfillment: (method: "pickup" | "ship") => void;
};
const CartContext = createContext<Ctx | null>(null);
export const useCart = () => {
  const c = use(CartContext);
  if (!c) throw new Error("useCart must be used inside CartProvider");
  return c;
};

/** What the cart will look like once the server agrees, so a new quantity shows the moment it is clicked. */
function withQuantity(cart: CartView | null, { variantId, quantity }: { variantId: number; quantity: number }): CartView | null {
  if (!cart) return cart;
  const lines = cart.lines.flatMap((l) => l.variantId !== variantId ? [l]
    : quantity > 0 ? [{ ...l, quantity, lineCents: l.unitCents === null ? null : l.unitCents * quantity }] : []);
  return {
    ...cart, lines,
    count: lines.reduce((n, l) => n + l.quantity, 0),
    subtotalCents: lines.reduce((n, l) => n + (l.problem ? 0 : l.lineCents ?? 0), 0),
  };
}

export function CartProvider({ initial, children }: { initial: CartView | null; children: React.ReactNode }) {
  const [saved, setCart] = useState(initial);
  // Falls back to the saved cart by itself if the server refuses the change.
  const [cart, showQuantity] = useOptimistic(saved, withQuantity);
  const [seen, setSeen] = useState(initial);
  const [open, setOpen] = useState(false);
  const [busy, start] = useTransition();
  const toast = useToast();

  // When the server sends a newer cart (after navigation), take it.
  if (initial !== seen) { setSeen(initial); setCart(initial); }

  const apply = useCallback((r: Result<CartView>) => {
    if (r.ok) setCart(r.data);
    else toast(r.error, { bad: true });
    return r.ok;
  }, [toast]);

  const value = useMemo<Ctx>(() => ({
    cart, busy, open, setOpen,
    add: (variantId, quantity = 1, opts) => new Promise((done) => start(async () => {
      const ok = apply(await addItem(variantId, quantity).catch(() => ({ ok: false as const, error: "No connection. Try again." })));
      if (ok && !opts?.quiet) setOpen(true);
      done(ok);
    })),
    setQuantity: (variantId, quantity) => start(async () => { showQuantity({ variantId, quantity }); apply(await setItem(variantId, quantity).catch(() => ({ ok: false as const, error: "No connection. Try again." }))); }),
    setFulfillment: (method) => start(async () => { apply(await chooseFulfillment(method).catch(() => ({ ok: false as const, error: "No connection. Try again." }))); }),
  }), [cart, busy, open, apply, showQuantity]);

  return <CartContext value={value}>{children}</CartContext>;
}
