"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { bookingInput, createBooking } from "@/lib/bookings";
import { UserError } from "@/lib/result";
import { type DemoReply, getDemoChoices } from "./data";

const FAILED = "Your request did not go through. Try again, or call us to book.";

// Stops one script from taking every open time. In memory, so it is per server and resets on restart.
const recent = new Map<string, number[]>();
const LIMIT = 3, HOUR = 3_600_000;

/** The hosting proxy adds the real address last; anything before it can be made up by the sender. */
async function sender() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",").at(-1)?.trim() || h.get("x-real-ip") || "local";
}

export async function requestDemo(raw: unknown): Promise<DemoReply> {
  // People never see this field, so only a bot fills it in.
  const trap = z.object({ website: z.literal("") }).safeParse(raw);
  if (!trap.success) return { message: FAILED };

  const input = bookingInput.safeParse(raw);
  if (!input.success) {
    const errors = Object.fromEntries(Object.entries(z.flattenError(input.error).fieldErrors).map(([k, v]) => [k, v?.[0]]));
    return { message: errors.productIds ?? errors.startsAt ?? "Fix the fields marked in red, then try again.", errors };
  }

  const who = await sender();
  const now = Date.now();
  const mine = (recent.get(who) ?? []).filter((t) => now - t < HOUR);
  if (mine.length >= LIMIT) return { message: "You have sent several requests in the last hour. Call us and we will book it with you." };

  let publicId: string;
  try {
    publicId = await createBooking(input.data);
    recent.set(who, [...mine, now]);
  } catch (e) {
    if (e instanceof UserError) return { message: e.message, choices: await getDemoChoices() };
    console.error(e);
    return { message: FAILED };
  }
  redirect(`/demo/${publicId}`);
}
