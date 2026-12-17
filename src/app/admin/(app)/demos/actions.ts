"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { demoBookings, demoStatus } from "@/db/schema";
import { adminAction } from "@/lib/auth";
import { type DemoStatus, restoreBookingTime, rescheduleBooking, setBookingStatus } from "@/lib/bookings";
import { UserError } from "@/lib/result";

const rowId = z.int32().positive();

export async function changeDemoStatus(id: number, status: DemoStatus) {
  return adminAction(async () => {
    await setBookingStatus(rowId.parse(id), z.enum(demoStatus.enumValues).parse(status));
    revalidatePath("/", "layout");
  });
}

export async function moveDemo(id: number, startsAt: string) {
  return adminAction(async () => {
    const time = z.iso.datetime().safeParse(startsAt);
    if (!time.success) throw new UserError("Choose a time.");
    const was = await rescheduleBooking(rowId.parse(id), time.data);
    revalidatePath("/", "layout");
    return was;
  });
}

/** For Undo only: puts the demo back at its old time and length, even if that time is no longer open. */
export async function restoreDemoTime(id: number, startsAt: string, endsAt: string) {
  return adminAction(async () => {
    const at = z.iso.datetime().parse(startsAt), until = z.iso.datetime().parse(endsAt);
    await restoreBookingTime(rowId.parse(id), new Date(at), new Date(until));
    revalidatePath("/", "layout");
  });
}

export async function saveDemoNote(id: number, note: string) {
  return adminAction(async () => {
    const text = z.string().trim().max(2000).safeParse(note);
    if (!text.success) throw new UserError("Keep the note under 2,000 characters.");
    const [row] = await db.update(demoBookings).set({ adminNote: text.data }).where(eq(demoBookings.id, rowId.parse(id))).returning({ id: demoBookings.id });
    if (!row) throw new UserError("That demo no longer exists.");
    revalidatePath("/", "layout");
  });
}
