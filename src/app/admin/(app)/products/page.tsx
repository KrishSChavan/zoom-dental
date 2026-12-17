import type { Metadata } from "next";
import { PageHead } from "@/components/admin/parts";
import { ProductList } from "@/components/admin/product-list";
import { ButtonLink } from "@/components/ui/button";
import { listProducts } from "@/lib/admin-products";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Products" };

export default async function Products() {
  await requireAdmin();
  return (
    <>
      <PageHead title="Products" hint="Change a price here, or open a product to edit everything else." action={<ButtonLink href="/admin/products/new">Add product</ButtonLink>} />
      <ProductList products={await listProducts()} />
    </>
  );
}
