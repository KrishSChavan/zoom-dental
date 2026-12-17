"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminAction } from "@/lib/auth";
import { saveContent } from "@/lib/content";
import { type Content, type ContentKey, contentSchemas } from "@/lib/content-schema";

export async function saveSection<K extends ContentKey>(key: K, value: Content[K]) {
  return adminAction(async () => {
    await saveContent(z.enum(Object.keys(contentSchemas) as ContentKey[]).parse(key), value);
    revalidatePath("/", "layout");
  });
}
