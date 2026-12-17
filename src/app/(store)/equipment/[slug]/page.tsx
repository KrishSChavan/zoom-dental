import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { EquipmentCategory } from "@/components/store/equipment-category";
import { EquipmentMachine } from "@/components/store/equipment-machine";
import { getCategories, getEquipment, getProduct } from "@/lib/catalog";

/** One address serves both: a category if the name matches one, otherwise a machine. */
const find = cache(async (slug: string) => {
  const category = (await getCategories("equipment")).find((c) => c.slug === slug);
  return { category, machine: category ? null : await getProduct("equipment", slug) };
});

export async function generateMetadata({ params }: PageProps<"/equipment/[slug]">): Promise<Metadata> {
  const { category, machine } = await find((await params).slug);
  if (category) return { title: category.name, description: category.blurb };
  return machine ? { title: machine.name, description: machine.description || machine.tagline } : notFound();
}

export default async function EquipmentSlugPage({ params }: PageProps<"/equipment/[slug]">) {
  const { category, machine } = await find((await params).slug);
  if (category) return <EquipmentCategory name={category.name} blurb={category.blurb} machines={await getEquipment(category.slug)} />;
  if (!machine) return notFound();
  const names = Object.fromEntries((await getCategories("equipment")).map((c) => [c.slug, c.name]));
  return <EquipmentMachine product={machine} categories={names} />;
}
