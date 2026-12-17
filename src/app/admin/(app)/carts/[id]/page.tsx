import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AddToCart, type CartChoice, CartEditor, DeleteCart } from "@/components/admin/cart-editor";
import { PageHead, Panel } from "@/components/admin/parts";
import { requireAdmin } from "@/lib/auth";
import { getCart } from "@/lib/cart";
import { getConsumables, getEquipment } from "@/lib/catalog";
import { money, optionLabel } from "@/lib/format";
import { formatDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Cart" };

export default async function CartPage({ params }: PageProps<"/admin/carts/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const cart = /^\d{1,9}$/.test(id) ? await getCart(Number(id), { forAdmin: true }) : null;
  if (!cart) notFound();
  const products = [...await getConsumables(), ...await getEquipment()].filter((p) => p.canBuy);
  const choices = products.flatMap((p) => p.variants.map((v): CartChoice => ({
    variantId: v.id, name: p.name, option: optionLabel(v.options, p.optionNames), sku: v.sku, priceCents: v.priceCents!, stock: v.stock,
  })));

  return (
    <>
      <PageHead title={`Cart ${cart.id}`} back={{ href: "/admin/carts", label: "carts" }} action={<DeleteCart cartId={cart.id} />}
        hint={`Last change ${formatDateTime(cart.updatedAt)}. ${cart.fulfillment === "pickup" ? "Picking up in Miami." : "Wants it shipped."} The customer sees your changes the next time they open a page.`} />
      <div className="grid gap-8">
        <Panel flush title="Items">
          <CartEditor cartId={cart.id} lines={cart.lines} />
          {cart.lines.length > 0 && <p className="flex justify-between border-t border-line px-5 py-4 text-lg"><span>Subtotal</span><span className="font-medium tabular-nums">{money(cart.subtotalCents)}</span></p>}
        </Panel>
        <Panel title="Add an item"><AddToCart cartId={cart.id} choices={choices} /></Panel>
      </div>
    </>
  );
}
