"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { bookingInput, createBooking } from "@/lib/bookings";
import { UserError } from "@/lib/result";
import { type DemoReply, getDemoChoices } from "./data";

const FAILED = "Your request did not go through. Try again, or call us to book.";

export async function requestDemo(raw: unknown): Promise<DemoReply> {
  // People never see this field, so only a bot fills it in.
  const trap = z.object({ website: z.literal("") }).safeParse(raw);
  if (!trap.success) return { message: FAILED };

  const input = bookingInput.safeParse(raw);
  if (!input.success) {
    const errors = Object.fromEntries(Object.entries(z.flattenError(input.error).fieldErrors).map(([k, v]) => [k, v?.[0]]));
    return { message: errors.productIds ?? errors.startsAt ?? "Fix the fields marked in red, then try again.", errors };
  }

  let publicId: string;
  try {
    publicId = await createBooking(input.data);
  } catch (e) {
    if (e instanceof UserError) return { message: e.message, choices: await getDemoChoices() };
    console.error(e);
    return { message: FAILED };
  }
  redirect(`/demo/${publicId}`);
}
