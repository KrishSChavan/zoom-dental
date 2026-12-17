import Link from "next/link";
import { ViewTransition } from "react";
import { ProductPicture } from "@/components/art";
import { ButtonLink } from "@/components/ui/button";
import type { CatalogProduct } from "@/lib/catalog";
import { priceText } from "@/lib/format";
import { BackLink } from "./shop-back";

export function EquipmentCategory({ name, blurb, machines }: { name: string; blurb: string; machines: CatalogProduct[] }) {
  return (
    <div className="wrap pt-6">
      <BackLink href="/equipment">All equipment</BackLink>
      <div className="mt-8 grid items-end gap-x-10 gap-y-5 pb-12 sm:mt-12 lg:grid-cols-[1.15fr_1fr] lg:pb-16">
        <h1 className="enter text-display">{name}</h1>
        <p className="enter max-w-[30rem] text-xl text-ink/80" style={{ "--delay": "0.08s" } as React.CSSProperties}>{blurb}</p>
      </div>
      {!machines.length && <p className="border-t border-line py-10 text-lg">Nothing is listed here right now. <Link href="/contact" className="text-blue underline underline-offset-4">Contact us</Link> and we will tell you what is available.</p>}
      <ul>
        {machines.map((p) => (
          <li key={p.id} className="grid items-center gap-x-14 gap-y-7 border-t border-line py-10 md:grid-cols-2 lg:py-14">
            <Link href={p.href} tabIndex={-1} aria-hidden="true" className="group block aspect-[5/4] rounded-2xl bg-tint/60 p-[7%] transition-colors duration-300 hover:bg-tint">
              <ViewTransition name={`product-${p.id}`} share="auto" default="none">
                <div className="size-full transition-transform duration-700 ease-out group-hover:scale-[1.03]"><ProductPicture product={p} className="size-full" /></div>
              </ViewTransition>
            </Link>
            <div className="max-w-[34rem]">
              <h2 className="text-title"><Link href={p.href} className="hover:underline hover:decoration-2 hover:underline-offset-8">{p.name}</Link></h2>
              <p className="mt-2 text-xl text-ink/80">{p.tagline}</p>
              <p className="mt-5 text-muted">{p.description}</p>
              <p className="mt-5 font-medium">{priceText(p) ?? "Price on request"}</p>
              <div className="mt-7 flex flex-wrap gap-3">
                <ButtonLink href={`/demo?product=${p.slug}`} aria-label={`Book a demo of ${p.name}`}>Book a demo</ButtonLink>
                <ButtonLink href={p.href} variant="secondary" aria-label={`See details of ${p.name}`}>See details</ButtonLink>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
