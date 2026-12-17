import { asc, desc, eq, exists, inArray } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHead, Panel } from "@/components/admin/parts";
import { db } from "@/db";
import { cartItems, carts, products, variants } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { money, plural } from "@/lib/format";
import { formatDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Carts" };

const LIMIT = 100;
const cols = "lg:grid lg:grid-cols-[7rem_1fr_11rem_6rem] lg:gap-6";

export default async function CartsPage() {
  await requireAdmin();
  const rows = await db.select({ id: carts.id, updatedAt: carts.updatedAt }).from(carts)
    .where(exists(db.select({ id: cartItems.cartId }).from(cartItems).where(eq(cartItems.cartId, carts.id))))
    .orderBy(desc(carts.updatedAt)).limit(LIMIT);
  const items = rows.length ? await db.select({ cartId: cartItems.cartId, quantity: cartItems.quantity, name: products.name, priceCents: variants.priceCents })
    .from(cartItems).innerJoin(variants, eq(variants.id, cartItems.variantId)).innerJoin(products, eq(products.id, variants.productId))
    .where(inArray(cartItems.cartId, rows.map((r) => r.id))).orderBy(asc(cartItems.addedAt), asc(cartItems.variantId)) : [];

  return (
    <>
      <PageHead title="Carts" hint="What visitors have in their carts right now. We do not know who they are until they order, so each cart has a number." />
      <Panel flush>
        {rows.length === 0 ? <Empty>No open carts. A cart shows up here when a visitor adds something to it.</Empty> : (
          <>
            <div className={`hidden border-b border-line px-5 py-3 text-sm font-medium text-muted ${cols}`} aria-hidden="true"><span>Cart</span><span>Items</span><span>Last change</span><span className="text-right">Value</span></div>
            <ul>
              {rows.map((c) => {
                const mine = items.filter((i) => i.cartId === c.id);
                return (
                  <li key={c.id} className="border-b border-line last:border-b-0">
                    <Link href={`/admin/carts/${c.id}`} className={`flex flex-col gap-1 px-5 py-4 -outline-offset-2 transition-colors hover:bg-paper/60 ${cols}`}>
                      <span className="font-medium">Cart {c.id}</span>
                      <span className="min-w-0">{mine.slice(0, 3).map((i) => `${i.quantity} x ${i.name}`).join(", ")}{mine.length > 3 && `, and ${plural(mine.length - 3, "more item")}`}</span>
                      <span className="text-muted"><span className="lg:hidden">Last change </span>{formatDateTime(c.updatedAt)}</span>
                      <span className="tabular-nums lg:text-right">{money(mine.reduce((n, i) => n + i.quantity * i.priceCents, 0))}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Panel>
      {rows.length === LIMIT && <p className="mt-4 text-muted">Showing the {LIMIT} most recent carts.</p>}
    </>
  );
}
