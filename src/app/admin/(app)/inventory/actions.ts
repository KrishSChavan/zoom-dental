"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { stockHistory } from "@/lib/admin-products";
import { adminAction } from "@/lib/auth";
import { adjustStock, setStock } from "@/lib/inventory";
import { UserError } from "@/lib/result";

const id = z.number().int().positive().max(2_147_483_647);
const change = z.object({
  variantId: id,
  by: z.enum(["set", "add"]),
  amount: z.number().int().min(0).max(999_999),
  reason: z.enum(["count", "received", "damaged", "other"]),
  /** For "set": the count on screen when typing began, so a newer count is not overwritten. */
  was: z.number().int().min(0).optional(),
});

/** Returns how much the count really moved, so Undo can reverse exactly that. */
export async function changeStock(input: z.input<typeof change>) {
  return adminAction(async (admin) => {
    const r = change.safeParse(input);
    if (!r.success) throw new UserError("Enter a whole number, 0 or more.");
    const { variantId, by, amount, reason, was } = r.data;
    const c = { variantId, reason, adminUserId: admin.id };
    const moved = await db.transaction(async (tx) => {
      // Adding nothing reads the count and holds the row until this is done.
      const before = await adjustStock({ ...c, delta: 0 }, tx);
      if (by === "set" && was !== undefined && before !== was && before !== amount) throw new UserError(`The count is now ${before}, not ${was}. Check your number, then enter it again.`);
      const after = by === "set" ? await setStock({ ...c, stock: amount }, tx) : await adjustStock({ ...c, delta: amount }, tx);
      return after - before;
    });
    revalidatePath("/", "layout");
    return moved;
  });
}

/** Adds an opposite entry to the log. Nothing in the log is ever removed. */
export async function undoStock(variantId: number, moved: number) {
  return adminAction(async (admin) => {
    const r = z.tuple([id, z.number().int().min(-999_999).max(999_999)]).safeParse([variantId, moved]);
    if (!r.success) throw new UserError("That change cannot be undone. Type the right count instead.");
    await adjustStock({ variantId: r.data[0], delta: -r.data[1], reason: "other", note: "Undid the last change", adminUserId: admin.id });
    revalidatePath("/", "layout");
  });
}

export async function getHistory(variantId: number) {
  return adminAction(async () => {
    const r = id.safeParse(variantId);
    if (!r.success) throw new UserError("That item no longer exists.");
    return stockHistory(r.data);
  });
}
