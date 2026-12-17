import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/admin/parts";
import { ProductForm } from "@/components/admin/product-form";
import { ButtonLink } from "@/components/ui/button";
import { formChoices, loadProduct } from "@/lib/admin-products";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Edit product" };
const back = { href: "/admin/products", label: "products" };

export default async function EditProduct({ params }: PageProps<"/admin/products/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const product = /^\d{1,9}$/.test(id) ? await loadProduct(Number(id)) : null;
  if (!product) {
    return (
      <>
        <PageHead back={back} title="Product not found" hint="It may have been an old link. Find the product in the list instead." />
        <Link href="/admin/products" className="font-medium text-blue underline underline-offset-4">All products</Link>
      </>
    );
  }
  return (
    <>
      <PageHead back={back} title={product.draft.name}
        hint={product.href ? undefined : "Hidden from the site. Switch on \"Visible on the site\" under Selling to show it."}
        action={product.href && <ButtonLink href={product.href} target="_blank" variant="secondary">View on site</ButtonLink>} />
      <ProductForm key={id} choices={await formChoices()} initial={product.draft} counts={product.counts} />
    </>
  );
}
