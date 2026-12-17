import "server-only";
import { and, asc, eq, inArray, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { brands, categories, productImages, products, variants } from "@/db/schema";

export type CatalogVariant = {
  id: number; sku: string; options: Record<string, string>; stock: number; priceCents: number | null;
};
export type CatalogProduct = {
  id: number; slug: string; name: string; type: "equipment" | "consumable";
  tagline: string; description: string; highlights: string[]; specs: { label: string; value: string }[];
  optionNames: string[]; art: string; brochureUrl: string | null;
  category: { slug: string; name: string }; brand: { slug: string; name: string } | null;
  images: { url: string; alt: string }[];
  variants: CatalogVariant[];
  /** Can be added to the cart right now, ignoring stock. */
  canBuy: boolean;
  inStock: boolean;
  /** Null when the owner chose not to show a price. */
  priceFrom: number | null;
  priceTo: number | null;
  href: string;
};

/** Consumables can always be bought. Equipment only when the owner switched it on. */
export function isBuyable(p: { type: "equipment" | "consumable"; buyOnline: boolean; visible: boolean }) {
  return p.visible && (p.type === "consumable" || p.buyOnline);
}

async function load(where?: SQL): Promise<CatalogProduct[]> {
  const rows = await db
    .select({ p: products, c: categories, b: brands })
    .from(products)
    .innerJoin(categories, eq(categories.id, products.categoryId))
    .leftJoin(brands, eq(brands.id, products.brandId))
    .where(and(eq(products.visible, true), where))
    .orderBy(asc(products.sort), asc(products.name));
  if (!rows.length) return [];
  const ids = rows.map((r) => r.p.id);
  const vs = await db.select().from(variants)
    .where(and(inArray(variants.productId, ids), eq(variants.active, true)))
    .orderBy(asc(variants.sort), asc(variants.id));
  const imgs = await db.select().from(productImages).where(inArray(productImages.productId, ids))
    .orderBy(asc(productImages.sort), asc(productImages.id));

  return rows.map(({ p, c, b }) => {
    const canBuy = isBuyable(p);
    const showPrice = canBuy || p.showPrice;
    const mine = vs.filter((v) => v.productId === p.id);
    const prices = showPrice ? mine.map((v) => v.priceCents) : [];
    return {
      id: p.id, slug: p.slug, name: p.name, type: p.type, tagline: p.tagline, description: p.description,
      highlights: p.highlights, specs: p.specs, optionNames: p.optionNames, art: p.art, brochureUrl: p.brochureUrl,
      category: { slug: c.slug, name: c.name }, brand: b && { slug: b.slug, name: b.name },
      images: imgs.filter((i) => i.productId === p.id).map((i) => ({ url: i.url, alt: i.alt || p.name })),
      variants: mine.map((v) => ({
        id: v.id, sku: v.sku, options: v.options,
        // A hidden price never leaves the server; equipment stock only matters when it can be bought.
        stock: canBuy ? v.stock : 0, priceCents: showPrice ? v.priceCents : null,
      })),
      canBuy: canBuy && mine.length > 0,
      inStock: canBuy && mine.some((v) => v.stock > 0),
      priceFrom: prices.length ? Math.min(...prices) : null,
      priceTo: prices.length ? Math.max(...prices) : null,
      href: `/${p.type === "equipment" ? "equipment" : "shop"}/${p.slug}`,
    };
  });
}

export const getEquipment = (categorySlug?: string) =>
  load(and(eq(products.type, "equipment"), categorySlug ? eq(categories.slug, categorySlug) : undefined));

export const getConsumables = () => load(eq(products.type, "consumable"));

export async function getProduct(type: "equipment" | "consumable", slug: string) {
  return (await load(and(eq(products.type, type), eq(products.slug, slug))))[0] ?? null;
}

/** Keeps the order the owner chose. */
export async function getProductsByIds(ids: number[]) {
  if (!ids.length) return [];
  const found = await load(inArray(products.id, ids));
  return ids.flatMap((id) => found.find((p) => p.id === id) ?? []);
}

export const getCategories = (type?: "equipment" | "consumable") =>
  db.select().from(categories).where(type ? eq(categories.type, type) : undefined).orderBy(asc(categories.sort));
