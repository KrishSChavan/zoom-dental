import "server-only";
import { randomBytes } from "node:crypto";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { cartItems, carts, productImages, products, variants } from "@/db/schema";
import { isBuyable } from "./catalog";
import { optionLabel } from "./format";
import { UserError } from "./result";

export type CartLine = {
  variantId: number; name: string; option: string; sku: string; href: string;
  art: string; image: string | null; quantity: number; stock: number;
  /** Null for shoppers when the item is no longer sold online, since its price may be private. */
  unitCents: number | null; lineCents: number | null;
  /** Set when the line can no longer be bought as it stands. */
  problem: string | null;
};
export type CartView = {
  id: number; lines: CartLine[]; count: number; subtotalCents: number;
  fulfillment: "pickup" | "ship"; hasProblem: boolean; updatedAt: Date;
};

export const MAX_QUANTITY = 999;

export async function findCartId(token: string | undefined) {
  if (!token) return null;
  const [c] = await db.select({ id: carts.id }).from(carts).where(eq(carts.token, token));
  return c?.id ?? null;
}

export async function createCart() {
  const token = randomBytes(24).toString("base64url");
  const [c] = await db.insert(carts).values({ token }).returning({ id: carts.id });
  return { id: c.id, token };
}

export async function getCart(cartId: number, { forAdmin = false } = {}): Promise<CartView | null> {
  const [cart] = await db.select().from(carts).where(eq(carts.id, cartId));
  if (!cart) return null;
  const rows = await db
    .select({ i: cartItems, v: variants, p: products })
    .from(cartItems)
    .innerJoin(variants, eq(variants.id, cartItems.variantId))
    .innerJoin(products, eq(products.id, variants.productId))
    .where(eq(cartItems.cartId, cartId))
    .orderBy(asc(cartItems.addedAt), asc(cartItems.variantId));
  const productIds = [...new Set(rows.map((r) => r.p.id))];
  const imgs = productIds.length
    ? await db.select().from(productImages).where(inArray(productImages.productId, productIds)).orderBy(asc(productImages.sort), asc(productImages.id))
    : [];

  const lines = rows.map(({ i, v, p }): CartLine => {
    const gone = !isBuyable(p) || !v.active;
    const problem = gone ? "No longer sold online. Remove it to continue."
      : v.stock === 0 ? "Out of stock. Remove it to continue."
      : i.quantity > v.stock ? `Only ${v.stock} left. Lower the quantity to continue.` : null;
    return {
      variantId: v.id, name: p.name, option: optionLabel(v.options, p.optionNames), sku: v.sku,
      href: `/${p.type === "equipment" ? "equipment" : "shop"}/${p.slug}`, art: p.art,
      image: imgs.find((x) => x.productId === p.id)?.url ?? null,
      quantity: i.quantity, problem,
      ...(gone && !forAdmin ? { unitCents: null, lineCents: null, stock: 0 } : { unitCents: v.priceCents, lineCents: v.priceCents * i.quantity, stock: v.stock }),
    };
  });
  return {
    id: cart.id, lines, fulfillment: cart.fulfillment, updatedAt: cart.updatedAt,
    count: lines.reduce((n, l) => n + l.quantity, 0),
    subtotalCents: lines.reduce((n, l) => n + (l.problem ? 0 : l.lineCents ?? 0), 0),
    hasProblem: lines.some((l) => l.problem),
  };
}

function checkQuantity(q: number, min: number) {
  if (!Number.isInteger(q) || q < min || q > MAX_QUANTITY) throw new UserError(`Enter a quantity from ${min} to ${MAX_QUANTITY}.`);
}

/** Sets a line to an exact quantity (0 removes it), or adds to what is there. */
async function write(cartId: number, variantId: number, next: (current: number) => number, restore = false) {
  return db.transaction(async (tx) => {
    // Locking the cart makes two quick clicks add up instead of overwriting each other.
    const [cart] = await tx.select({ id: carts.id }).from(carts).where(eq(carts.id, cartId)).for("update");
    if (!cart) throw new UserError("That cart no longer exists.");
    const line = and(eq(cartItems.cartId, cartId), eq(cartItems.variantId, variantId));
    const [existing] = await tx.select({ q: cartItems.quantity }).from(cartItems).where(line);
    const quantity = next(existing?.q ?? 0);
    checkQuantity(quantity, 0);

    if (quantity === 0) {
      await tx.delete(cartItems).where(line);
    } else if (restore) {
      await tx.insert(cartItems).values({ cartId, variantId, quantity })
        .onConflictDoUpdate({ target: [cartItems.cartId, cartItems.variantId], set: { quantity } });
    } else {
      const [row] = await tx.select({ v: variants, p: products }).from(variants)
        .innerJoin(products, eq(products.id, variants.productId)).where(eq(variants.id, variantId));
      if (!row || !row.v.active || !isBuyable(row.p)) throw new UserError("That item is not sold online right now.");
      const raising = quantity > (existing?.q ?? 0);
      if (raising && quantity > row.v.stock) {
        throw new UserError(row.v.stock === 0 ? "That item is out of stock."
          : `Only ${row.v.stock} in stock${existing ? `, and ${existing.q} already in the cart` : ""}.`);
      }
      await tx.insert(cartItems).values({ cartId, variantId, quantity })
        .onConflictDoUpdate({ target: [cartItems.cartId, cartItems.variantId], set: { quantity } });
    }
    await tx.update(carts).set({ updatedAt: new Date() }).where(eq(carts.id, cartId));
  });
}

export function addToCart(cartId: number, variantId: number, quantity: number) {
  checkQuantity(quantity, 1);
  return write(cartId, variantId, (n) => n + quantity);
}
export const setCartQuantity = (cartId: number, variantId: number, quantity: number) => write(cartId, variantId, () => quantity);

/** Admin undo: puts a line back exactly as it was, even if it can no longer be bought. getCart flags it. */
export const restoreCartQuantity = (cartId: number, variantId: number, quantity: number) => write(cartId, variantId, () => quantity, true);

export async function setFulfillment(cartId: number, fulfillment: "pickup" | "ship") {
  await db.update(carts).set({ fulfillment, updatedAt: new Date() }).where(eq(carts.id, cartId));
}

export async function deleteCart(cartId: number) {
  await db.delete(carts).where(eq(carts.id, cartId));
}
