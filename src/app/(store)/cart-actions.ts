"use server";

import { type CartView, addToCart, getCart, setCartQuantity, setFulfillment } from "@/lib/cart";
import { ensureMyCartId, myCartId } from "@/lib/cart-cookie";
import { type Result, UserError } from "@/lib/result";

async function run(cartId: () => Promise<number | null>, work: (id: number) => Promise<void>): Promise<Result<CartView>> {
  try {
    const id = await cartId();
    if (!id) return { ok: false, error: "Your cart has expired. Add the item again." };
    await work(id);
    const cart = await getCart(id);
    return cart ? { ok: true, data: cart } : { ok: false, error: "Your cart has expired. Add the item again." };
  } catch (e) {
    if (e instanceof UserError) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "Your cart did not update. Try again." };
  }
}

// Arguments come from the browser, so each is checked before use.
const int = (n: unknown) => {
  if (typeof n !== "number" || !Number.isInteger(n) || Math.abs(n) > 2_000_000_000) throw new UserError("Enter a whole number.");
  return n;
};

export async function addItem(variantId: number, quantity: number) {
  // Check first, so a bad request does not create an empty cart.
  return run(async () => { int(variantId); int(quantity); return ensureMyCartId(); }, (id) => addToCart(id, variantId, quantity));
}
export async function setItem(variantId: number, quantity: number) {
  return run(myCartId, (id) => setCartQuantity(id, int(variantId), int(quantity)));
}
export async function chooseFulfillment(method: "pickup" | "ship") {
  return run(myCartId, (id) => setFulfillment(id, method === "ship" ? "ship" : "pickup"));
}
