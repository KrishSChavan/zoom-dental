import type { Metadata } from "next";
import { InventoryTable } from "@/components/admin/inventory-table";
import { PageHead } from "@/components/admin/parts";
import { listInventory } from "@/lib/admin-products";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Inventory" };

export default async function Inventory() {
  await requireAdmin();
  return (
    <>
      <PageHead title="Inventory" hint="Type a new count over the old one. When a delivery comes in, choose Add stock and enter how many arrived. Counts save when you press Enter or click away." />
      <InventoryTable rows={await listInventory()} />
    </>
  );
}
