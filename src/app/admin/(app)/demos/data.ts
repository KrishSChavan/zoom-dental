import "server-only";
import { asc, eq, inArray, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { demoBookingProducts, demoBookings, products } from "@/db/schema";

export type Demo = typeof demoBookings.$inferSelect & { machines: string[] };

export async function loadDemos(where: SQL | undefined, order: SQL = asc(demoBookings.startsAt)): Promise<Demo[]> {
  const rows = await db.select().from(demoBookings).where(where).orderBy(order);
  if (!rows.length) return [];
  const machines = await db.select({ bookingId: demoBookingProducts.bookingId, name: products.name }).from(demoBookingProducts)
    .innerJoin(products, eq(products.id, demoBookingProducts.productId))
    .where(inArray(demoBookingProducts.bookingId, rows.map((r) => r.id))).orderBy(asc(products.sort));
  return rows.map((r) => ({ ...r, machines: machines.filter((m) => m.bookingId === r.id).map((m) => m.name) }));
}
