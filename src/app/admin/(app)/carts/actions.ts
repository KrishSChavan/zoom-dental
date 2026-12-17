"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminAction } from "@/lib/auth";
import { addToCart, deleteCart, restoreCartQuantity, setCartQuantity } from "@/lib/cart";
import { UserError } from "@/lib/result";

const rowId = z.int32().positive();
const whole = (n: unknown) => {
  const r = z.int().safeParse(n);
  if (!r.success) throw new UserError("Enter a whole number.");
  return r.data;
};

export async function setCartItem(cartId: number, variantId: number, quantity: number) {
  return adminAction(async () => {
    await setCartQuantity(rowId.parse(cartId), rowId.parse(variantId), whole(quantity));
    revalidatePath("/", "layout");
  });
}

/** For Undo only: restores the line exactly, even if it is now over stock or no longer sold. */
export async function restoreCartItem(cartId: number, variantId: number, quantity: number) {
  return adminAction(async () => {
    await restoreCartQuantity(rowId.parse(cartId), rowId.parse(variantId), z.int().min(0).max(999).parse(quantity));
    revalidatePath("/", "layout");
  });
}

export async function addCartItem(cartId: number, variantId: number) {
  return adminAction(async () => {
    await addToCart(rowId.parse(cartId), rowId.parse(variantId), 1);
    revalidatePath("/", "layout");
  });
}

// No revalidatePath: it would redraw the page of the cart that was just deleted.
// The form moves to the list instead, which always loads fresh.
export async function removeCart(cartId: number) {
  return adminAction(async () => {
    await deleteCart(rowId.parse(cartId));
  });
}
