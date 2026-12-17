import "server-only";
import { and, eq } from "drizzle-orm";
import { db, type Tx } from "@/db";
import { orders, payments } from "@/db/schema";
import { money } from "./format";
import { UserError } from "./result";

export type Order = typeof orders.$inferSelect;

/** An order is completed once it is paid in full and in the customer's hands, and open again if either is undone. */
async function settle(tx: Tx, id: number, change: Partial<Pick<Order, "paymentStatus" | "fulfillmentStatus">>) {
  const [o] = await tx.update(orders).set(change).where(eq(orders.id, id)).returning();
  const done = o.paymentStatus === "paid" && (o.fulfillmentStatus === "picked_up" || o.fulfillmentStatus === "delivered");
  await tx.update(orders).set({ status: done ? "completed" : "open" }).where(eq(orders.id, id));
}

async function lockOrder(tx: Tx, id: number) {
  const [o] = await tx.select().from(orders).where(eq(orders.id, id)).for("update");
  if (!o) throw new UserError("That order no longer exists.");
  if (o.status === "cancelled") throw new UserError("This order was cancelled.");
  return o;
}

async function paidCents(tx: Tx, orderId: number) {
  const rows = await tx.select({ cents: payments.amountCents }).from(payments).where(and(eq(payments.orderId, orderId), eq(payments.status, "paid")));
  return rows.reduce((n, p) => n + p.cents, 0);
}

/** Records a wire the owner has seen arrive at the bank. Nothing contacts the bank. */
export async function markWireReceived(input: { orderId: number; amountCents: number; reference: string; note?: string; adminUserId: number }) {
  if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) throw new UserError("Enter the amount that arrived.");
  await db.transaction(async (tx) => {
    const o = await lockOrder(tx, input.orderId);
    const due = o.totalCents - (await paidCents(tx, o.id));
    if (due <= 0) throw new UserError("This order is already paid in full.");
    if (input.amountCents > due) throw new UserError(`Only ${money(due)} is still due on this order.`);
    await tx.insert(payments).values({
      orderId: o.id, method: "wire", status: "paid", amountCents: input.amountCents,
      reference: input.reference.trim().slice(0, 100), note: (input.note ?? "").trim().slice(0, 500),
      adminUserId: input.adminUserId, receivedAt: new Date(),
    });
    await settle(tx, o.id, { paymentStatus: input.amountCents === due ? "paid" : "partially_paid" });
  });
}

/** Takes back a wire the owner recorded by mistake. The line stays in the history, marked as such. */
export async function undoWire(orderId: number, paymentId: number) {
  await db.transaction(async (tx) => {
    const o = await lockOrder(tx, orderId);
    const [p] = await tx.select().from(payments).where(and(eq(payments.id, paymentId), eq(payments.orderId, o.id)));
    if (!p || p.method !== "wire" || p.status !== "paid" || !p.adminUserId) throw new UserError("Only a wire you recorded here can be taken back.");
    await tx.update(payments).set({ status: "failed", note: [p.note, "Recorded by mistake and taken back."].filter(Boolean).join("\n") }).where(eq(payments.id, p.id));
    await settle(tx, o.id, { paymentStatus: (await paidCents(tx, o.id)) > 0 ? "partially_paid" : "awaiting_transfer" });
  });
}

export const NEXT_FULFILLMENT = {
  pickup: ["unfulfilled", "ready_for_pickup", "picked_up"],
  ship: ["unfulfilled", "shipped", "delivered"],
} as const satisfies Record<string, Order["fulfillmentStatus"][]>;

export async function setFulfillmentStatus(orderId: number, status: Order["fulfillmentStatus"]) {
  await db.transaction(async (tx) => {
    const o = await lockOrder(tx, orderId);
    const steps: readonly string[] = NEXT_FULFILLMENT[o.fulfillment];
    if (!steps.includes(status)) throw new UserError("That step does not apply to this order.");
    await settle(tx, o.id, { fulfillmentStatus: status });
  });
}
