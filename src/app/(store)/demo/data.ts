import "server-only";
import { getOpenDays } from "@/lib/bookings";
import { getEquipment } from "@/lib/catalog";

/** What the booking form can offer right now. */
export async function getDemoChoices() {
  const [equipment, days] = await Promise.all([getEquipment(), getOpenDays()]);
  const machines = equipment.map(({ id, slug, name, art, images, category }) => ({ id, slug, name, art, images: images.slice(0, 1), category: category.name }));
  return { machines, days };
}
export type DemoChoices = Awaited<ReturnType<typeof getDemoChoices>>;
export type DemoMachine = DemoChoices["machines"][number];

export type DemoReply = {
  message: string;
  /** First problem per field, keyed by field name. */
  errors?: Record<string, string | undefined>;
  /** Sent when a choice may have gone stale. */
  choices?: DemoChoices;
};
