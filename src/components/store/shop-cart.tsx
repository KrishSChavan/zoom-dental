"use client";

import { ButtonLink } from "@/components/ui/button";
import { useCart } from "./cart-context";
import { CartLines, focusIfEmptied, CheckoutSummary, FulfillmentChoice } from "./cart-parts";

/** The cart as a full page. Same parts as the drawer. */
export function ShopCart({ phone, pickup }: { phone: string; pickup: React.ReactNode }) {
  const { cart } = useCart();
  if (!cart?.lines.length) return (
    <div className="mt-8 border-t border-line pt-8">
      <p className="mb-7 text-xl">Nothing here yet.</p>
      <div className="flex flex-wrap gap-3"><ButtonLink ref={focusIfEmptied} href="/shop">Shop supplies</ButtonLink><ButtonLink href="/equipment" variant="secondary">See equipment</ButtonLink></div>
    </div>
  );
  return (
    <div className="mt-12 grid items-start gap-x-16 gap-y-10 lg:grid-cols-[1fr_24rem]">
      <section aria-label="Items" className="border-t border-line pt-6"><CartLines /></section>
      <section aria-label="Summary" className="grid gap-6 border-t border-line pt-6 lg:sticky lg:top-24">
        <FulfillmentChoice />
        {cart.fulfillment === "pickup" && pickup}
        <div className="border-t border-line pt-6"><CheckoutSummary phone={phone} /></div>
      </section>
    </div>
  );
}
