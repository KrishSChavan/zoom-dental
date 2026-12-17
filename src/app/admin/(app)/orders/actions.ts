"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fulfillmentStatus } from "@/db/schema";
import { adminAction } from "@/lib/auth";
import { markWireReceived, type Order, setFulfillmentStatus, undoWire } from "@/lib/orders";
import { UserError } from "@/lib/result";

const rowId = z.int32().positive();
const wire = z.object({
  orderId: rowId,
  amountCents: z.int32({ error: "Enter the amount that arrived, like 4900 or 4900.50." }).positive("Enter the amount that arrived."),
  reference: z.string().max(100, "Keep the bank reference under 100 characters."),
  note: z.string().max(500, "Keep the note under 500 characters."),
});

export async function recordWire(input: z.input<typeof wire>) {
  return adminAction(async (admin) => {
    const r = wire.safeParse(input);
    if (!r.success) throw new UserError(r.error.issues[0].message);
    await markWireReceived({ ...r.data, adminUserId: admin.id });
    revalidatePath("/", "layout");
  });
}

export async function takeBackWire(orderId: number, paymentId: number) {
  return adminAction(async () => {
    await undoWire(rowId.parse(orderId), rowId.parse(paymentId));
    revalidatePath("/", "layout");
  });
}

export async function changeFulfillment(orderId: number, status: Order["fulfillmentStatus"]) {
  return adminAction(async () => {
    await setFulfillmentStatus(rowId.parse(orderId), z.enum(fulfillmentStatus.enumValues).parse(status));
    revalidatePath("/", "layout");
  });
}
