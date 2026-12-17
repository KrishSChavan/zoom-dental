import "server-only";
import { cache } from "react";
import { db } from "@/db";
import { siteContent } from "@/db/schema";
import { type Content, contentDefaults, type ContentKey, contentSchemas } from "./content-schema";
import { UserError } from "./result";

/** All editable site text. Anything missing or damaged falls back to its default. */
export const getContent = cache(async (): Promise<Content> => {
  const rows = await db.select().from(siteContent);
  const out: Record<string, unknown> = { ...contentDefaults };
  for (const r of rows) {
    const parsed = contentSchemas[r.key as ContentKey]?.safeParse(r.value);
    if (parsed?.success) out[r.key] = parsed.data;
  }
  return out as Content;
});

export async function saveContent<K extends ContentKey>(key: K, value: unknown) {
  if (!Object.hasOwn(contentSchemas, key)) throw new UserError("Unknown section.");
  const parsed = contentSchemas[key].safeParse(value);
  if (!parsed.success) throw new UserError(parsed.error.issues[0].message);
  await db.insert(siteContent).values({ key, value: parsed.data })
    .onConflictDoUpdate({ target: siteContent.key, set: { value: parsed.data, updatedAt: new Date() } });
}
