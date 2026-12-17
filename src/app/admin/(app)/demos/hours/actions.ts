"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { demoAvailability, demoBlocks } from "@/db/schema";
import { adminAction } from "@/lib/auth";
import { pgCode, UserError } from "@/lib/result";
import { isDay, miamiDay } from "@/lib/time";
import { dayProblem, type Range, weekInput } from "./rules";

export async function saveWeek(input: Range[][]) {
  return adminAction(async () => {
    const week = weekInput.parse(input);
    const problem = week.map(dayProblem).find(Boolean);
    if (problem) throw new UserError(problem);
    const rows = week.flatMap((ranges, weekday) => ranges.map((r) => ({ weekday, startMinute: r.start, endMinute: r.end })));
    await db.transaction(async (tx) => {
      await tx.delete(demoAvailability);
      if (rows.length) await tx.insert(demoAvailability).values(rows);
    });
    revalidatePath("/", "layout");
  });
}

const day = z.string().refine(isDay, "Choose a date.");

export async function blockDay(dayInput: string, reasonInput: string) {
  return adminAction(async () => {
    const input = z.object({ day, reason: z.string().trim().max(80, "Keep the reason under 80 characters.") }).safeParse({ day: dayInput, reason: reasonInput });
    if (!input.success) throw new UserError(input.error.issues[0].message);
    if (input.data.day < miamiDay(new Date())) throw new UserError("That date has passed. Choose a later one.");
    try {
      await db.insert(demoBlocks).values(input.data);
    } catch (e) {
      if (pgCode(e) === "23505") throw new UserError("That day is already blocked.");
      throw e;
    }
    revalidatePath("/", "layout");
  });
}

export async function unblockDay(dayInput: string) {
  return adminAction(async () => {
    await db.delete(demoBlocks).where(eq(demoBlocks.day, day.parse(dayInput)));
    revalidatePath("/", "layout");
  });
}
