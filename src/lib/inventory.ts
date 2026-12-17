import "server-only";
import { eq } from "drizzle-orm";
import { db, type Tx } from "@/db";
import { inventoryMovements, variants } from "@/db/schema";
import { UserError } from "./result";

export type MovementReason = (typeof inventoryMovements.$inferSelect)["reason"];
type Change = { variantId: number; reason: MovementReason; note?: string; adminUserId?: number };

/** The only way stock changes. Every change leaves a row in the stock log. */
async function write(tx: Tx, c: Change, next: (current: number) => number) {
  const [v] = await tx.select({ stock: variants.stock }).from(variants).where(eq(variants.id, c.variantId)).for("update");
  if (!v) throw new UserError("That item no longer exists.");
  const stock = next(v.stock);
  if (!Number.isInteger(stock) || stock > 1_000_000) throw new UserError("Enter a whole number.");
  if (stock < 0) throw new UserError(`There are only ${v.stock} in stock.`);
  if (stock === v.stock) return stock;
  await tx.update(variants).set({ stock }).where(eq(variants.id, c.variantId));
  await tx.insert(inventoryMovements).values({
    variantId: c.variantId, delta: stock - v.stock, stockAfter: stock,
    reason: c.reason, note: c.note ?? "", adminUserId: c.adminUserId,
  });
  return stock;
}

/** Set the count to what is physically on the shelf. */
export function setStock(c: Change & { stock: number }, tx?: Tx) {
  return tx ? write(tx, c, () => c.stock) : db.transaction((t) => write(t, c, () => c.stock));
}

/** Add or remove an amount, such as a delivery of 20. */
export function adjustStock(c: Change & { delta: number }, tx?: Tx) {
  return tx ? write(tx, c, (n) => n + c.delta) : db.transaction((t) => write(t, c, (n) => n + c.delta));
}
