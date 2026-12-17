import type { Metadata } from "next";
import { PageHead } from "@/components/admin/parts";
import { ProductForm } from "@/components/admin/product-form";
import { formChoices } from "@/lib/admin-products";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Add product" };

export default async function NewProduct() {
  await requireAdmin();
  return (
    <>
      <PageHead back={{ href: "/admin/products", label: "products" }} title="Add product" hint="A name, a category, a SKU and a price are enough to start. The rest can wait." />
      <ProductForm choices={await formChoices()} counts={{}} initial={{
        id: null, updatedAt: null, name: "", type: "consumable", categoryId: null, brand: "", tagline: "", description: "", art: "box", highlights: "", specs: [], images: [], optionNames: [],
        showPrice: false, buyOnline: false, visible: true,
        variants: [{ key: "first", id: null, values: [], sku: "", price: "", stock: "0", stockWas: null, lowStockAt: "5", weight: "", length: "", width: "", height: "", active: true }],
      }} />
    </>
  );
}
