import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { orders, payments } from "@/db/schema";
import { money } from "./format";
import { UserError } from "./result";

export type Order = typeof orders.$inferSelect;
const RECEIVED = new Set(["paid"]);

/** Records a wire the owner has seen arrive at the bank. Nothing contacts the bank. */
export async function markWireReceived(input: { orderId: number; amountCents: number; reference: string; note?: string; adminUserId: number }) {
  if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) throw new UserError("Enter the amount that arrived.");
  await db.transaction(async (tx) => {
    const [o] = await tx.select().from(orders).where(eq(orders.id, input.orderId)).for("update");
    if (!o) throw new UserError("That order no longer exists.");
    if (o.status === "cancelled") throw new UserError("This order was cancelled.");
    const all = await tx.select().from(payments).where(eq(payments.orderId, o.id));
    const paid = all.filter((p) => RECEIVED.has(p.status)).reduce((n, p) => n + p.amountCents, 0);
    const due = o.totalCents - paid;
    if (due <= 0) throw new UserError("This order is already paid in full.");
    if (input.amountCents > due) throw new UserError(`Only ${money(due)} is still due on this order.`);
    await tx.insert(payments).values({
      orderId: o.id, method: "wire", status: "paid", amountCents: input.amountCents,
      reference: input.reference.trim().slice(0, 100), note: (input.note ?? "").trim().slice(0, 500),
      adminUserId: input.adminUserId, receivedAt: new Date(),
    });
    await tx.update(orders).set({ paymentStatus: input.amountCents === due ? "paid" : "partially_paid" }).where(eq(orders.id, o.id));
  });
}

export const NEXT_FULFILLMENT = {
  pickup: ["unfulfilled", "ready_for_pickup", "picked_up"],
  ship: ["unfulfilled", "shipped", "delivered"],
} as const satisfies Record<string, Order["fulfillmentStatus"][]>;

export async function setFulfillmentStatus(orderId: number, status: Order["fulfillmentStatus"]) {
  const [o] = await db.select().from(orders).where(eq(orders.id, orderId));
  if (!o) throw new UserError("That order no longer exists.");
  if (o.status === "cancelled") throw new UserError("This order was cancelled.");
  const steps: readonly string[] = NEXT_FULFILLMENT[o.fulfillment];
  if (!steps.includes(status)) throw new UserError("That step does not apply to this order.");
  await db.update(orders).set({ fulfillmentStatus: status }).where(eq(orders.id, orderId));
}
