import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { createCart, findCartId, getCart } from "./cart";

const COOKIE = "zd_cart";

/** The visitor's cart, or null if they have not added anything yet. */
export const getMyCart = cache(async () => {
  const id = await findCartId((await cookies()).get(COOKIE)?.value);
  return id ? getCart(id) : null;
});

const OPTIONS = {
  httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 60,
  secure: process.env.NODE_ENV === "production" && !process.env.ALLOW_HTTP,
} as const;

/** Server actions only: finds the visitor's cart ID, or null. Each use keeps the cart for another 60 days. */
export async function myCartId() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  const id = await findCartId(token);
  if (id && token) jar.set(COOKIE, token, OPTIONS);
  return id;
}

/** Server actions only: finds or starts the visitor's cart. */
export async function ensureMyCartId() {
  const existing = await myCartId();
  if (existing) return existing;
  const { id, token } = await createCart();
  (await cookies()).set(COOKIE, token, OPTIONS);
  return id;
}
