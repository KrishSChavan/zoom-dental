import "server-only";
import { and, asc, desc, eq, inArray, like, max, or, sql } from "drizzle-orm";
import type { ProductDraft, ProductInput } from "@/app/admin/(app)/products/schema";
import { ART_KINDS } from "@/components/art";
import { db, type Tx } from "@/db";
import { adminUsers, brands, categories, inventoryMovements, productImages, products, variants } from "@/db/schema";
import { isBuyable } from "./catalog";
import { money, optionLabel } from "./format";
import { setStock } from "./inventory";
import { pgCode, UserError } from "./result";
import { deleteUpload, uploadExists } from "./uploads";

export async function listProducts() {
  const rows = await db.select({ p: products, category: categories.name, brand: brands.name }).from(products)
    .innerJoin(categories, eq(categories.id, products.categoryId)).leftJoin(brands, eq(brands.id, products.brandId))
    .orderBy(asc(products.type), asc(products.sort), asc(products.name));
  const vs = await db.select().from(variants).where(eq(variants.active, true)).orderBy(asc(variants.sort), asc(variants.id));
  const imgs = await db.select().from(productImages).orderBy(asc(productImages.sort), asc(productImages.id));
  return rows.map(({ p, category, brand }) => {
    const mine = vs.filter((v) => v.productId === p.id);
    const prices = mine.map((v) => v.priceCents);
    return {
      id: p.id, name: p.name, type: p.type, category, brand, art: p.art, visible: p.visible,
      image: imgs.find((i) => i.productId === p.id)?.url ?? null,
      skus: mine.map((v) => v.sku).join(" "),
      priceFrom: prices.length ? Math.min(...prices) : null, priceTo: prices.length ? Math.max(...prices) : null,
      onlyVariantId: mine.length === 1 ? mine[0].id : null,
      options: mine.length, stock: mine.reduce((n, v) => n + v.stock, 0),
    };
  });
}
export type ProductRow = Awaited<ReturnType<typeof listProducts>>[number];

/** Every visible option, with whether it needs restocking. Machines only count when sold online. */
export async function listInventory() {
  const rows = await db.select({ v: variants, p: products }).from(variants)
    .innerJoin(products, eq(products.id, variants.productId)).where(eq(variants.active, true))
    .orderBy(desc(products.type), asc(products.sort), asc(products.name), asc(variants.sort), asc(variants.id));
  return rows.map(({ v, p }) => ({
    id: v.id, productId: p.id, name: p.name, option: optionLabel(v.options, p.optionNames), sku: v.sku, stock: v.stock,
    low: isBuyable(p) && v.stock <= v.lowStockAt,
  }));
}
export type InventoryRow = Awaited<ReturnType<typeof listInventory>>[number];

export async function stockHistory(variantId: number) {
  return db.select({
    id: inventoryMovements.id, delta: inventoryMovements.delta, stockAfter: inventoryMovements.stockAfter,
    reason: inventoryMovements.reason, note: inventoryMovements.note, at: inventoryMovements.createdAt, who: adminUsers.name,
  }).from(inventoryMovements).leftJoin(adminUsers, eq(adminUsers.id, inventoryMovements.adminUserId))
    .where(eq(inventoryMovements.variantId, variantId)).orderBy(desc(inventoryMovements.createdAt), desc(inventoryMovements.id)).limit(100);
}
export type StockChange = Awaited<ReturnType<typeof stockHistory>>[number];

export async function formChoices() {
  const cats = await db.select({ id: categories.id, name: categories.name, type: categories.type }).from(categories).orderBy(asc(categories.sort));
  const names = await db.select({ name: brands.name }).from(brands).orderBy(asc(brands.name));
  return { categories: cats, brands: names.map((b) => b.name) };
}

const asText = (n: number | null) => (n === null ? "" : String(n));

/** A saved product in the shape the form edits, plus current counts kept apart so they can refresh on their own. */
export async function loadProduct(id: number) {
  const [row] = await db.select({ p: products, brand: brands.name }).from(products)
    .leftJoin(brands, eq(brands.id, products.brandId)).where(eq(products.id, id));
  if (!row) return null;
  const { p } = row;
  const vs = await db.select().from(variants).where(eq(variants.productId, id)).orderBy(asc(variants.sort), asc(variants.id));
  const images = await db.select({ url: productImages.url, alt: productImages.alt }).from(productImages)
    .where(eq(productImages.productId, id)).orderBy(asc(productImages.sort), asc(productImages.id));
  const draft: ProductDraft = {
    id, updatedAt: p.updatedAt.toISOString(), name: p.name, type: p.type, categoryId: p.categoryId, brand: row.brand ?? "", tagline: p.tagline, description: p.description,
    art: ART_KINDS.find((k) => k === p.art) ?? "box", highlights: p.highlights.join("\n"), specs: p.specs, images, optionNames: p.optionNames,
    showPrice: p.showPrice, buyOnline: p.buyOnline, visible: p.visible,
    variants: vs.map((v) => ({
      key: `v${v.id}`, id: v.id, values: p.optionNames.map((n) => v.options[n] ?? ""), sku: v.sku, price: money(v.priceCents),
      stock: null, stockWas: null, lowStockAt: String(v.lowStockAt), active: v.active,
      weight: asText(v.weightLb), length: asText(v.lengthIn), width: asText(v.widthIn), height: asText(v.heightIn),
    })),
  };
  return {
    draft, counts: Object.fromEntries(vs.map((v) => [v.id, v.stock])),
    href: p.visible ? `/${p.type === "equipment" ? "equipment" : "shop"}/${p.slug}` : null,
  };
}

const slugify = (s: string) => s.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "item";

/** "press-ingots", then "press-ingots-2" when that is taken. */
async function freeSlug(tx: Tx, table: typeof products | typeof brands, name: string) {
  const base = slugify(name);
  const taken = new Set((await tx.select({ slug: table.slug }).from(table)
    .where(or(eq(table.slug, base), like(table.slug, `${base}-%`)))).map((r) => r.slug));
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}

async function brandIdFor(tx: Tx, name: string) {
  if (!name) return null;
  const [found] = await tx.select({ id: brands.id }).from(brands).where(eq(sql`lower(${brands.name})`, name.toLowerCase()));
  if (found) return found.id;
  const [made] = await tx.insert(brands).values({ name, slug: await freeSlug(tx, brands, name) }).returning({ id: brands.id });
  return made.id;
}

/**
 * Marks a product as changed, so a form opened before this refuses to save over it.
 * Always moves forward by at least a millisecond, the precision the form sees.
 */
export const touched = sql<Date>`greatest(now(), ${products.updatedAt} + interval '1 millisecond')`;

/** Creates or updates a product with its photos and options, all or nothing. Returns its ID. */
export async function saveProduct(input: ProductInput, adminUserId: number) {
  let saved: { id: number; removedPhotos: string[] };
  try {
    saved = await db.transaction((tx) => write(tx, input, adminUserId));
  } catch (e) {
    if (pgCode(e) === "23505") throw await duplicateSku(input);
    throw e;
  }
  // A save that still has this photo either loaded after it was removed, so it cannot have it, or is refused as out of date.
  for (const url of saved.removedPhotos) {
    const [used] = await db.select({ id: productImages.id }).from(productImages).where(eq(productImages.url, url)).limit(1);
    if (!used) await deleteUpload(url);
  }
  return saved.id;
}

async function write(tx: Tx, input: ProductInput, adminUserId: number) {
  const { id: existingId, name, type, tagline, description, art, highlights, specs, optionNames, showPrice, buyOnline, visible } = input;
  const [locked] = existingId ? await tx.select().from(products).where(eq(products.id, existingId)).for("update") : [];
  const current = existingId ? await tx.select().from(variants).where(eq(variants.productId, existingId)).for("update") : [];
  // Counts first, so a count that moved is always reported, whatever else is wrong.
  const moved = current.filter((c) => input.variants.some((v) => v.id === c.id && v.stock !== null && v.stockWas !== c.stock));
  if (moved.length) {
    const what = moved.map((c) => `${optionLabel(c.options, locked?.optionNames) || locked?.name || c.sku} is now ${c.stock}`).join(", ");
    throw new UserError(`${moved.length > 1 ? "Some counts" : "A count"} changed while this page was open. ${what}. Check your ${moved.length > 1 ? "numbers" : "number"}, then save again.`);
  }
  if (existingId && !locked) throw new UserError("That product no longer exists.");
  if (locked && locked.updatedAt.toISOString() !== input.updatedAt) {
    throw new UserError("This product changed while this page was open. Reload the page to see the latest, then make your change again.");
  }

  const [category] = await tx.select().from(categories).where(eq(categories.id, input.categoryId!));
  if (category?.type !== type) throw new UserError("Choose a category that matches the product type.");
  const values = {
    name, type, categoryId: category.id, brandId: await brandIdFor(tx, input.brand),
    tagline, description, art, highlights, specs, optionNames, showPrice, buyOnline, visible,
  };

  let id: number;
  if (existingId) {
    await tx.update(products).set({ ...values, updatedAt: touched }).where(eq(products.id, existingId));
    id = existingId;
  } else {
    const [{ last }] = await tx.select({ last: max(products.sort) }).from(products);
    [{ id }] = await tx.insert(products).values({ ...values, slug: await freeSlug(tx, products, name), sort: (last ?? 0) + 1 }).returning({ id: products.id });
  }

  const before = (await tx.delete(productImages).where(eq(productImages.productId, id)).returning({ url: productImages.url })).map((i) => i.url);
  const urls = input.images.map((i) => i.url);
  for (const url of urls) if (!before.includes(url) && !(await uploadExists(url))) throw new UserError("One of the photos is missing. Remove it and add it again.");
  if (urls.length) await tx.insert(productImages).values(input.images.map((image, sort) => ({ ...image, productId: id, sort })));

  // Move changed SKUs out of the way first, so two options can swap.
  const renamed = input.variants.filter((v) => v.id && current.some((c) => c.id === v.id && c.sku !== v.sku)).map((v) => v.id!);
  if (renamed.length) await tx.update(variants).set({ sku: sql`'changing-' || ${variants.id}` }).where(and(eq(variants.productId, id), inArray(variants.id, renamed)));

  for (const [sort, v] of input.variants.entries()) {
    const row = {
      sku: v.sku, options: Object.fromEntries(optionNames.map((n, i) => [n, v.values[i] ?? ""])), priceCents: v.price, lowStockAt: v.lowStockAt,
      weightLb: v.weight, lengthIn: v.length, widthIn: v.width, heightIn: v.height, active: v.active, sort,
    };
    if (!v.id) {
      const [made] = await tx.insert(variants).values({ ...row, productId: id }).returning({ id: variants.id });
      await setStock({ variantId: made.id, stock: v.stock ?? 0, reason: "initial", note: "Opening count", adminUserId }, tx);
      continue;
    }
    if (!current.some((c) => c.id === v.id)) throw new UserError("One of the options no longer exists. Reload the page and try again.");
    await tx.update(variants).set(row).where(eq(variants.id, v.id));
    if (v.stock !== null) await setStock({ variantId: v.id, stock: v.stock, reason: "count", adminUserId }, tx);
  }
  return { id, removedPhotos: before.filter((url) => !urls.includes(url)) };
}

async function duplicateSku(input: ProductInput) {
  const skus = input.variants.map((v) => v.sku);
  const taken = await db.select({ id: variants.id, sku: variants.sku, name: products.name }).from(variants)
    .innerJoin(products, eq(products.id, variants.productId)).where(inArray(variants.sku, skus));
  const clash = taken.find((t) => !input.variants.some((v) => v.id === t.id && v.sku === t.sku));
  return new UserError(clash ? `SKU ${clash.sku} is already used by ${clash.name}. Choose a different one.` : "That did not save because something with the same name was just added. Try again.");
}
