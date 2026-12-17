"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { products, variants } from "@/db/schema";
import { loadProduct, saveProduct, touched } from "@/lib/admin-products";
import { adminAction } from "@/lib/auth";
import { UserError } from "@/lib/result";
import { saveUpload } from "@/lib/uploads";
import { type ProductDraft, productSchema } from "./schema";

function check<T extends z.ZodType>(schema: T, value: unknown): z.output<T> {
  const r = schema.safeParse(value);
  if (!r.success) throw new UserError(r.error.issues[0].message);
  return r.data;
}
const id = z.number().int().positive().max(2_147_483_647);

export async function save(draft: ProductDraft) {
  return adminAction(async (admin) => {
    const savedId = await saveProduct(check(productSchema, draft), admin.id);
    revalidatePath("/", "layout");
    return (await loadProduct(savedId))!.draft;
  });
}

export async function uploadPhoto(form: FormData) {
  return adminAction(async () => {
    const file = form instanceof FormData && form.get("photo");
    if (!(file instanceof File) || !file.size) throw new UserError("Choose a photo to add.");
    return saveUpload(file);
  });
}

export async function setVisible(productId: number, visible: boolean) {
  return adminAction(async () => {
    await db.update(products).set({ visible: check(z.boolean(), visible), updatedAt: touched }).where(eq(products.id, check(id, productId)));
    revalidatePath("/", "layout");
  });
}

export async function setPrice(variantId: number, cents: number) {
  return adminAction(async () => {
    const priceCents = check(z.number().int().min(0).max(999_999_999), cents);
    await db.transaction(async (tx) => {
      const [v] = await tx.update(variants).set({ priceCents }).where(eq(variants.id, check(id, variantId))).returning({ productId: variants.productId });
      if (!v) throw new UserError("That item no longer exists.");
      await tx.update(products).set({ updatedAt: touched }).where(eq(products.id, v.productId));
    });
    revalidatePath("/", "layout");
  });
}
