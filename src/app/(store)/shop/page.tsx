import type { Metadata } from "next";
import { ShopBrowser } from "@/components/store/shop-browser";
import { getCategories, getConsumables } from "@/lib/catalog";

export const metadata: Metadata = { title: "Shop supplies" };

export default async function ShopPage() {
  const [products, categories] = await Promise.all([getConsumables(), getCategories("consumable")]);
  return (
    <div className="wrap pt-14 sm:pt-20">
      <h1 className="enter text-display">Supplies</h1>
      <ShopBrowser products={products} categories={categories.filter((c) => products.some((p) => p.category.slug === c.slug)).map(({ slug, name }) => ({ slug, name }))} />
    </div>
  );
}
