import { asc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FulfillmentActions, TakeBackWire, WireReceived } from "@/components/admin/order-actions";
import { PageHead, Panel, Status } from "@/components/admin/parts";
import { db } from "@/db";
import { customers, orderItems, orders, payments } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { money } from "@/lib/format";
import { NEXT_FULFILLMENT, type Order } from "@/lib/orders";
import { formatDateTime, formatLongDate } from "@/lib/time";

export const metadata: Metadata = { title: "Order" };

const METHOD = { card: "Card", ach: "Bank payment (ACH)", wire: "Wire" };
const ABOUT_PAYMENT: Partial<Record<Order["paymentStatus"], string>> = {
  unpaid: "No payment has been made yet.",
  awaiting_transfer: "When the wire shows up in your bank account, mark it received here.",
  partially_paid: "Part of the money has arrived.",
  processing: "Bank payments (ACH) take about 7 business days to clear, and can still be returned in that time.",
  under_review: "The payment is being checked. Wait for the result before you send anything.",
  failed: "The payment did not go through. Contact the customer for another way to pay.",
  returned: "The bank sent the payment back. Contact the customer for another way to pay.",
};
const SETTLED = ["paid", "partially_refunded", "refunded"];
const link = "inline-flex min-h-11 items-center break-all text-blue underline underline-offset-4";

export default async function OrderPage({ params }: PageProps<"/admin/orders/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const [row] = /^\d{1,9}$/.test(id) ? await db.select({ o: orders, c: customers }).from(orders).innerJoin(customers, eq(customers.id, orders.customerId)).where(eq(orders.id, Number(id))) : [];
  if (!row) notFound();
  const { o, c } = row;
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, o.id)).orderBy(asc(orderItems.id));
  const history = await db.select().from(payments).where(eq(payments.orderId, o.id)).orderBy(asc(payments.createdAt));

  const open = o.status !== "cancelled";
  const settled = SETTLED.includes(o.paymentStatus);
  const due = settled ? 0 : o.totalCents - history.filter((p) => p.status === "paid").reduce((n, p) => n + p.amountCents, 0);
  // While a wire is due, recording it is the one main button on the page.
  const wireDue = open && due > 0 && history.some((p) => p.method === "wire");
  // The "waiting for wire" line is a promise, not money. Once wires are recorded they tell the story.
  const shown = history.filter((p) => p.status !== "awaiting_transfer" || o.paymentStatus === "awaiting_transfer");
  const steps = NEXT_FULFILLMENT[o.fulfillment];
  const done = o.fulfillmentStatus === steps[steps.length - 1];
  const address = o.shippingAddress;

  return (
    <>
      <PageHead title={`Order ${o.number}`} back={{ href: "/admin/orders", label: "orders" }}
        hint={`${o.isSample ? "Sample order. " : ""}Placed ${formatLongDate(o.placedAt)}.`} />
      {!open && <p className="mb-6 text-lg text-bad">This order was cancelled.</p>}
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="grid gap-6">
          <div className="grid gap-6 md:grid-cols-2">
            <Panel title="Payment" action={<Status value={o.paymentStatus} />}>
              {due > 0 && open && <p className="text-xl font-medium">{money(due)} due</p>}
              <p className="mt-1 text-muted">{ABOUT_PAYMENT[o.paymentStatus] ?? `${money(o.totalCents)} order total.`}</p>
              {wireDue && <div className="mt-5"><WireReceived orderId={o.id} dueCents={due} /></div>}
            </Panel>
            <Panel title={o.fulfillment === "pickup" ? "Miami pickup" : "Shipping"} action={<Status value={o.fulfillmentStatus} />}>
              {open && !settled && !done && <p className="mb-4 font-medium text-bad">{o.paymentStatus === "processing" ? "The payment has not cleared yet." : `Not paid in full. ${money(due)} is still due.`}</p>}
              {done && <p className="mb-2 text-muted">Nothing left to do here.</p>}
              {open && <FulfillmentActions orderId={o.id} current={o.fulfillmentStatus} steps={steps} quiet={wireDue} />}
            </Panel>
          </div>

          <Panel title="Items" flush>
            <ul>
              {items.map((i) => (
                <li key={i.id} className="flex justify-between gap-6 border-b border-line px-5 py-4">
                  <div><p className="font-medium">{i.name}</p><p className="text-muted">{i.optionLabel && `${i.optionLabel}, `}SKU {i.sku}</p><p className="text-muted">{i.quantity} x {money(i.unitPriceCents)}</p></div>
                  <p className="tabular-nums">{money(i.quantity * i.unitPriceCents)}</p>
                </li>
              ))}
            </ul>
            <dl className="grid gap-1.5 px-5 py-4 tabular-nums [&>div]:flex [&>div]:justify-between">
              <div><dt>Subtotal</dt><dd>{money(o.subtotalCents)}</dd></div>
              <div><dt>Shipping</dt><dd>{o.fulfillment === "pickup" ? "Free pickup" : money(o.shippingCents)}</dd></div>
              <div><dt>Tax</dt><dd>{money(o.taxCents)}</dd></div>
              <div className="pt-1 text-lg font-medium"><dt>Total</dt><dd>{money(o.totalCents)}</dd></div>
            </dl>
          </Panel>

          <Panel title="Payment history" flush>
            {shown.length === 0 ? <p className="p-5 text-muted">No payments yet.</p> : (
              <ul>
                {shown.map((p) => (
                  <li key={p.id} className="flex justify-between gap-6 border-b border-line px-5 py-4 last:border-b-0">
                    <div className="min-w-0">
                      <p className="font-medium">{METHOD[p.method]}</p>
                      <p className="text-muted">{formatDateTime(p.receivedAt ?? p.createdAt)}</p>
                      {p.reference && <p className="break-words text-muted">Bank reference {p.reference}</p>}
                      {p.note && <p className="break-words whitespace-pre-line text-muted">{p.note}</p>}
                      {open && p.method === "wire" && p.status === "paid" && p.adminUserId && <TakeBackWire orderId={o.id} paymentId={p.id} cents={p.amountCents} />}
                    </div>
                    <div className="shrink-0 text-right"><p className="tabular-nums">{money(p.amountCents)}</p><Status value={p.status} /></div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <Panel title="Customer">
          <p className="font-medium">{c.name}</p>
          {c.practice && <p>{c.practice}</p>}
          <p className="mt-2"><a className={link} href={`mailto:${c.email}?subject=${encodeURIComponent(`Order ${o.number}`)}`}>{c.email}</a></p>
          {c.phone && <p><a className={link} href={`tel:${c.phone.replace(/[^\d+]/g, "")}`}>{c.phone}</a></p>}
          <div className="mt-4 border-t border-line pt-4">
            {address ? <><p className="text-sm text-muted">Ship to</p><p>{address.line1}{address.line2 && <><br />{address.line2}</>}<br />{address.city}, {address.state} {address.zip}</p></>
              : <p>{o.fulfillment === "pickup" ? "Picks up at the Miami warehouse." : "No shipping address. Ask the customer."}</p>}
          </div>
          {o.note && <div className="mt-4 border-t border-line pt-4"><p className="text-sm text-muted">Order note</p><p className="break-words whitespace-pre-line">{o.note}</p></div>}
        </Panel>
      </div>
    </>
  );
}
