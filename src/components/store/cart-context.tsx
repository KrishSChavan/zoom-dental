"use client";

import { createContext, use, useCallback, useMemo, useState, useTransition } from "react";
import { addItem, chooseFulfillment, setItem } from "@/app/(store)/cart-actions";
import { useToast } from "@/components/ui/providers";
import type { CartView } from "@/lib/cart";
import type { Result } from "@/lib/result";

type Ctx = {
  cart: CartView | null; busy: boolean; open: boolean; setOpen: (open: boolean) => void;
  add: (variantId: number, quantity?: number) => Promise<boolean>;
  setQuantity: (variantId: number, quantity: number) => void;
  setFulfillment: (method: "pickup" | "ship") => void;
};
const CartContext = createContext<Ctx | null>(null);
export const useCart = () => {
  const c = use(CartContext);
  if (!c) throw new Error("useCart must be used inside CartProvider");
  return c;
};

export function CartProvider({ initial, children }: { initial: CartView | null; children: React.ReactNode }) {
  const [cart, setCart] = useState(initial);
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
    add: (variantId, quantity = 1) => new Promise((done) => start(async () => {
      const ok = apply(await addItem(variantId, quantity).catch(() => ({ ok: false as const, error: "No connection. Try again." })));
      if (ok) setOpen(true);
      done(ok);
    })),
    setQuantity: (variantId, quantity) => start(async () => { apply(await setItem(variantId, quantity).catch(() => ({ ok: false as const, error: "No connection. Try again." }))); }),
    setFulfillment: (method) => start(async () => { apply(await chooseFulfillment(method).catch(() => ({ ok: false as const, error: "No connection. Try again." }))); }),
  }), [cart, busy, open, apply]);

  return <CartContext value={value}>{children}</CartContext>;
}
