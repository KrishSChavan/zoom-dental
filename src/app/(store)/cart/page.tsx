import type { Metadata } from "next";
import { ShopCart } from "@/components/store/shop-cart";
import { getContent } from "@/lib/content";

export const metadata: Metadata = { title: "Your cart" };

export default async function CartPage() {
  const { contact: c } = await getContent();
  return (
    <div className="wrap pt-14 sm:pt-20">
      <h1 className="enter text-display">Your cart</h1>
      <ShopCart phone={c.phone} pickup={
        <address className="text-muted not-italic">{c.address1}{c.address2 && `, ${c.address2}`}<br />{c.city}, {c.state} {c.zip}<br />{c.hours}</address>
      } />
    </div>
  );
}
