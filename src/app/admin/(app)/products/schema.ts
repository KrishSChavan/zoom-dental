import { z } from "zod";
import { ART_KINDS } from "@/components/art";
import { optionLabel, parseMoney } from "@/lib/format";

// The product form keeps what the owner typed as text. This checks it and turns it into
// real values. The browser uses it for messages next to fields; the server has the final say.
const text = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters.`);
const price = z.string().transform((v, ctx) => {
  const cents = parseMoney(v);
  if (cents !== null) return cents;
  ctx.addIssue("Enter a price like 120 or 120.50.");
  return z.NEVER;
});
export const wholeNumber = z.string().trim().regex(/^\d{1,6}$/, "Enter a whole number, 0 or more.").transform(Number);
const size = z.string().trim().refine((v) => v === "" || (/^\d{0,4}(\.\d{1,2})?$/.test(v) && Number(v) > 0), "Enter a number above 0, or leave it blank.")
  .transform((v) => (v ? Number(v) : null));
const id = z.number().int().positive().max(2_147_483_647);

const variant = z.object({
  key: z.string().max(40),
  id: id.nullable(),
  /** One value per option name, in the same order. */
  values: z.array(text(60)).max(3),
  sku: text(60).min(1, "Enter a SKU."),
  price,
  /** Null means the owner did not touch the count, so saving leaves it alone. */
  stock: wholeNumber.nullable(),
  /** The count on screen when the owner typed a new one. */
  stockWas: z.number().int().nullable(),
  lowStockAt: wholeNumber,
  weight: size, length: size, width: size, height: size,
  active: z.boolean(),
});

export const productSchema = z.object({
  id: id.nullable(),
  /** When the product last changed, as loaded. Saving is refused if it has changed since. Null for a new product. */
  updatedAt: z.string().max(40).nullable(),
  name: text(120).min(1, "Enter a name."),
  type: z.enum(["equipment", "consumable"]),
  categoryId: id.nullable().refine((v) => v !== null, "Choose a category."),
  brand: text(60),
  tagline: text(120),
  description: text(4000),
  art: z.enum(ART_KINDS),
  highlights: z.string().max(3000, "That is too long.").transform((v) => v.split("\n").map((l) => l.trim()).filter(Boolean)),
  specs: z.array(z.object({ label: text(60), value: text(200) })).max(40)
    .transform((rows) => rows.filter((r) => r.label || r.value))
    .refine((rows) => rows.every((r) => r.label && r.value), "Fill in both sides of each row, or remove it."),
  images: z.array(z.object({ url: z.string().max(500), alt: text(200) })).max(8, "Use up to 8 photos."),
  optionNames: z.array(text(30).min(1, "Enter a name, such as Shade.")).max(3),
  variants: z.array(variant).min(1).max(300, "Use up to 300 options."),
  showPrice: z.boolean(), buyOnline: z.boolean(), visible: z.boolean(),
}).superRefine((p, ctx) => {
  const issue = (message: string, ...path: (string | number)[]) => ctx.addIssue({ code: "custom", message, path });
  const lower = p.optionNames.map((n) => n.toLowerCase());
  lower.forEach((n, i) => { if (lower.indexOf(n) !== i) issue("Two options have the same name.", "optionNames", i); });
  if (!p.variants.some((v) => v.active)) issue("Keep at least one visible. To take the whole product down, switch off \"Visible on the site\".", "variants");

  const skus = new Set<string>(), combos = new Set<string>();
  p.variants.forEach((v, i) => {
    if (skus.has(v.sku)) issue("Another row uses this SKU.", "variants", i, "sku");
    skus.add(v.sku);
    if (!v.active) return;
    if (p.optionNames.some((_, n) => !v.values[n])) issue("Every row needs a value for each option. Add one above, or remove the option.", "variants");
    const combo = JSON.stringify(v.values);
    if (combos.has(combo)) issue(`${v.values.join(" / ") || "This product"} is visible twice. Hide one.`, "variants");
    combos.add(combo);
  });
});

/** What the form holds and sends. */
export type ProductDraft = z.input<typeof productSchema>;
export type DraftVariant = ProductDraft["variants"][number];
export type ProductInput = z.output<typeof productSchema>;

export const draftLabel = (v: DraftVariant) => optionLabel(Object.fromEntries(v.values.map((x, i) => [i, x])));
