import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ProductTile } from "@/components/store/product-tile";
import { ProductBack } from "@/components/store/shop-back";
import { Gallery } from "@/components/store/shop-gallery";
import { Specs } from "@/components/store/shop-specs";
import { VariantForm } from "@/components/store/variant-form";
import { getCategories, getConsumables, getProduct } from "@/lib/catalog";

const find = cache(async (slug: string) => (await getProduct("consumable", slug)) ?? notFound());

export async function generateMetadata({ params }: PageProps<"/shop/[slug]">): Promise<Metadata> {
  const p = await find((await params).slug);
  return { title: p.name, description: p.description || p.tagline };
}

export default async function SupplyPage({ params }: PageProps<"/shop/[slug]">) {
  const p = await find((await params).slug);
  const others = (await getConsumables()).filter((o) => o.category.slug === p.category.slug && o.id !== p.id).slice(0, 3);
  const categoryHref = `/shop?category=${p.category.slug}`;
  const categoryNames = Object.fromEntries((await getCategories("consumable")).map((c) => [c.slug, c.name]));
  return (
    <div className="wrap pt-6">
      <ProductBack href={categoryHref} name={p.category.name} categories={categoryNames} />
      <div className="mt-4 grid items-start gap-x-14 gap-y-8 lg:grid-cols-[1.15fr_1fr]">
        <div className="lg:sticky lg:top-24"><Gallery product={p} /></div>
        <div className="lg:pt-4">
          <h1 className="enter text-title">{p.name}</h1>
          <p className="enter mt-2 text-xl text-muted">{p.tagline}</p>
          <p className="mt-5 mb-8 max-w-[34rem] text-lg whitespace-pre-line">{p.description}</p>
          {p.canBuy ? <VariantForm key={p.id} product={p} /> : <p className="border-t border-line pt-5">Not available right now. <Link href="/contact" className="text-blue underline underline-offset-4">Contact us</Link> to ask when it is back.</p>}
          {p.specs.length > 0 && <div className="mt-14"><Specs specs={p.specs} /></div>}
        </div>
      </div>
      {others.length > 0 && (
        <section className="mt-28 grid gap-x-5 gap-y-8 border-t border-line pt-10 lg:grid-cols-[1fr_3fr]">
          <div>
            <h2 className="text-2xl tracking-tight">More in {p.category.name.charAt(0).toLowerCase() + p.category.name.slice(1)}</h2>
            <Link href={categoryHref} className="mt-2 inline-flex min-h-11 items-center font-medium text-blue underline underline-offset-4">See all</Link>
          </div>
          <div className="grid grid-cols-2 gap-x-5 gap-y-12 md:grid-cols-3">{others.map((o) => <ProductTile key={o.id} product={o} />)}</div>
        </section>
      )}
    </div>
  );
}
