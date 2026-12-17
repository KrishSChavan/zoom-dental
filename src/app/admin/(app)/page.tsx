import { and, asc, desc, eq, gt, inArray, ne, or, sql } from "drizzle-orm";
import { PageHead, Status } from "@/components/admin/parts";
import { TodayList, TodayRow } from "@/components/admin/today-list";
import { db } from "@/db";
import { cartItems, carts, customers, demoBookingProducts, demoBookings, orders, products, variants } from "@/db/schema";
import { listInventory } from "@/lib/admin-products";
import { requireAdmin } from "@/lib/auth";
import { money, plural } from "@/lib/format";
import { formatDate, formatDateTime, formatLongDate, formatTime } from "@/lib/time";

const SHOWN = 6;
const NEEDS_OWNER = ["awaiting_transfer", "under_review", "partially_paid", "failed", "returned"] as const;

export default async function Today() {
  await requireAdmin();
  const now = new Date();
  const demos = await db.select().from(demoBookings)
    .where(or(eq(demoBookings.status, "requested"), and(eq(demoBookings.status, "confirmed"), gt(demoBookings.endsAt, now))))
    .orderBy(asc(demoBookings.startsAt));
  const machines = demos.length ? await db.select({ bookingId: demoBookingProducts.bookingId, name: products.name }).from(demoBookingProducts)
    .innerJoin(products, eq(products.id, demoBookingProducts.productId)).where(inArray(demoBookingProducts.bookingId, demos.map((d) => d.id))) : [];
  const toHandle = await db.select({ o: orders, customer: customers.name, practice: customers.practice }).from(orders).innerJoin(customers, eq(customers.id, orders.customerId))
    .where(and(ne(orders.status, "cancelled"), or(inArray(orders.paymentStatus, [...NEEDS_OWNER]), and(eq(orders.status, "open"), eq(orders.fulfillmentStatus, "unfulfilled")))))
    .orderBy(asc(orders.placedAt));
  const openCarts = await db.select({
    id: carts.id, updatedAt: carts.updatedAt,
    count: sql<number>`sum(${cartItems.quantity})::int`, cents: sql<number>`sum(${cartItems.quantity}::float8 * ${variants.priceCents})`,
  }).from(carts).innerJoin(cartItems, eq(cartItems.cartId, carts.id)).innerJoin(variants, eq(variants.id, cartItems.variantId))
    .groupBy(carts.id).orderBy(desc(carts.updatedAt));
  const low = (await listInventory()).filter((r) => r.low).sort((a, b) => a.stock - b.stock);

  const requests = demos.filter((d) => d.status === "requested");
  const upcoming = demos.filter((d) => d.status === "confirmed");
  const todo = [
    requests.length && plural(requests.length, "demo request"),
    toHandle.length && plural(toHandle.length, "order"),
    low.length && `${plural(low.length, "item")} to restock`,
  ].filter(Boolean).join(", ");
  const more = (total: number, href: string) => (total > SHOWN ? { href, label: `See all ${total}` } : undefined);

  const demoRow = (d: (typeof demos)[number]) => (
    <TodayRow key={d.id} href={`/admin/demos/${d.id}`} title={d.practice} detail={machines.filter((m) => m.bookingId === d.id).map((m) => m.name).join(", ")}
      side={<><p>{formatDate(d.startsAt)}</p><p className="text-[0.9375rem] text-muted">{d.endsAt < now ? "Time has passed" : formatTime(d.startsAt)}</p></>} />
  );

  return (
    <>
      <PageHead title="Today" hint={`${formatLongDate(now)}. ${todo ? `Waiting for you: ${todo}.` : "You are all caught up. Nothing needs you right now."}`} />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <div className="grid gap-6">
          <TodayList title="New demo requests" empty="No new requests. They show up here as soon as someone books." more={more(requests.length, "/admin/demos")}>
            {requests.slice(0, SHOWN).map(demoRow)}
          </TodayList>
          <TodayList title="Orders to handle" empty="Every order is paid and on its way." more={more(toHandle.length, "/admin/orders")}>
            {toHandle.slice(0, SHOWN).map(({ o, customer, practice }) => (
              <TodayRow key={o.id} href={`/admin/orders/${o.id}`} title={<>{o.number}{o.isSample && <span className="font-normal text-muted"> Sample</span>}</>}
                detail={`${practice || customer}, ${money(o.totalCents)}`}
                side={<div className="grid justify-items-start gap-0.5 text-left text-[0.9375rem]">
                  <Status value={o.paymentStatus} />
                  {o.fulfillmentStatus === "unfulfilled" && <Status value="unfulfilled" />}
                </div>} />
            ))}
          </TodayList>
          <TodayList title="Confirmed demos" empty="No confirmed demos coming up." more={more(upcoming.length, "/admin/demos")}>
            {upcoming.slice(0, SHOWN).map(demoRow)}
          </TodayList>
        </div>
        <div className="grid gap-6">
          <TodayList title="Low or out of stock" empty="Nothing is low or out of stock." more={low.length ? { href: "/admin/inventory?show=low", label: low.length > SHOWN ? `See all ${low.length}` : "Open inventory" } : undefined}>
            {low.slice(0, SHOWN).map((r) => (
              <TodayRow key={r.id} href={`/admin/inventory?show=low&q=${encodeURIComponent(r.sku)}`} title={r.name} detail={[r.option, r.sku].filter(Boolean).join(", ")}
                side={r.stock === 0 ? <span className="text-bad">Out of stock</span> : `${r.stock} left`} />
            ))}
          </TodayList>
          <TodayList title="Open carts" empty="No one has a cart going right now." more={more(openCarts.length, "/admin/carts")}>
            {openCarts.slice(0, SHOWN).map((c) => (
              <TodayRow key={c.id} href={`/admin/carts/${c.id}`} title={`Cart ${c.id}`} detail={`Last changed ${formatDateTime(c.updatedAt)}`}
                side={<><p className="tabular-nums">{money(c.cents)}</p><p className="text-[0.9375rem] text-muted">{plural(c.count, "item")}</p></>} />
            ))}
          </TodayList>
        </div>
      </div>
    </>
  );
}
