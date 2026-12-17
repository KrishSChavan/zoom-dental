import { and, desc, eq, ilike, inArray, ne, or } from "drizzle-orm";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Tabs } from "@/components/admin/tabs";
import { Empty, PageHead, Panel, Status } from "@/components/admin/parts";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { db } from "@/db";
import { customers, orders } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { money } from "@/lib/format";
import { payment } from "@/lib/providers";
import { formatDate } from "@/lib/time";

export const metadata: Metadata = { title: "Orders" };

const LIMIT = 200;
const cols = "xl:grid-cols-[8rem_1fr_7rem_6rem_11rem_10rem] xl:gap-5";

export default async function OrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  await requireAdmin();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  // A search always looks through every order, so nothing seems to be missing.
  const all = params.view === "all" || !!q;
  const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const rows = await db.select({ o: orders, c: customers }).from(orders).innerJoin(customers, eq(customers.id, orders.customerId))
    .where(and(
      all ? undefined : and(ne(orders.status, "cancelled"), or(
        eq(orders.fulfillmentStatus, "unfulfilled"),
        inArray(orders.paymentStatus, ["unpaid", "awaiting_transfer", "under_review", "partially_paid", "failed", "returned"]),
      )),
      q ? or(ilike(orders.number, like), ilike(customers.name, like), ilike(customers.practice, like), ilike(customers.email, like)) : undefined,
    ))
    .orderBy(desc(orders.placedAt)).limit(LIMIT);

  return (
    <>
      <PageHead title="Orders" hint={payment.connected ? undefined : "These are sample orders to practice on. Real ones arrive here once online checkout is connected."} />
      <Form action="/admin/orders" className="mb-8 flex max-w-xl items-end gap-3" key={q}>
        <Field label="Find an order" name="q" type="search" placeholder="Order number, name or email" defaultValue={q} className="min-w-0 flex-1" />
        <Button type="submit" variant="secondary">Search</Button>
      </Form>
      <Tabs label="Show orders" current={q ? null : all ? "all" : "attention"} tabs={[
        { id: "attention", name: "Needs attention", href: "/admin/orders" }, { id: "all", name: "All orders", href: "/admin/orders?view=all" },
      ]} />
      {q && <p className="mt-5" role="status">{rows.length} found for &ldquo;{q}&rdquo;. <Link href="/admin/orders?view=all" className="text-blue underline underline-offset-4">Clear search</Link></p>}
      <Panel flush className="mt-5">
        {rows.length === 0 ? <Empty>{q ? "Check the spelling, or search for part of the name." : all ? "No orders yet." : "Nothing needs you right now."}</Empty> : (
          <>
            <div className={`hidden border-b border-line px-5 py-3 text-sm font-medium text-muted xl:grid ${cols}`} aria-hidden="true">
              <span>Order</span><span>Customer</span><span>Placed</span><span className="text-right">Total</span><span className="pl-4">Payment</span><span>Fulfillment</span>
            </div>
            <ul>
              {rows.map(({ o, c }) => (
                <li key={o.id} className="border-b border-line last:border-b-0">
                  <Link href={`/admin/orders/${o.id}`} className={`grid grid-cols-[1fr_auto] gap-x-5 gap-y-1 px-5 py-4 -outline-offset-2 transition-colors hover:bg-paper/60 ${cols}`}>
                    <span><span className="block font-medium">{o.number}</span>{o.isSample && <span className="block text-sm text-muted">Sample order</span>}{o.status === "cancelled" && <span className="block text-sm text-bad">Cancelled</span>}</span>
                    <span className="order-1 col-span-2 min-w-0 xl:order-none xl:col-span-1"><span className="block">{c.practice || c.name}</span>{c.practice && <span className="block text-sm text-muted">{c.name}</span>}</span>
                    <span className="order-2 col-span-2 text-muted xl:order-none xl:col-span-1"><span className="xl:hidden">Placed </span>{formatDate(o.placedAt)}</span>
                    <span className="text-right tabular-nums">{money(o.totalCents)}</span>
                    <span className="order-3 col-span-2 mt-2 flex justify-between gap-4 xl:order-none xl:col-span-1 xl:mt-0 xl:block xl:pl-4"><span className="text-muted xl:sr-only">Payment</span><Status value={o.paymentStatus} /></span>
                    <span className="order-4 col-span-2 flex justify-between gap-4 xl:order-none xl:col-span-1 xl:block"><span className="text-muted xl:sr-only">Fulfillment</span><Status value={o.fulfillmentStatus} /></span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </Panel>
      {rows.length === LIMIT && <p className="mt-4 text-muted">Showing the {LIMIT} most recent. Search to find older orders.</p>}
    </>
  );
}
