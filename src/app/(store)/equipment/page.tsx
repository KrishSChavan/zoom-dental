import type { Metadata } from "next";
import Link from "next/link";
import { ViewTransition } from "react";
import { ProductPicture } from "@/components/art";
import { getCategories, getEquipment } from "@/lib/catalog";
import { priceText } from "@/lib/format";

export const metadata: Metadata = { title: "Equipment" };

export default async function EquipmentPage() {
  const [categories, machines] = await Promise.all([getCategories("equipment"), getEquipment()]);
  return (
    <div className="wrap pt-14 sm:pt-20">
      <h1 className="enter text-display">Equipment</h1>
      <p className="enter mt-6 max-w-[34rem] pb-14 text-xl text-ink/80" style={{ "--delay": "0.08s" } as React.CSSProperties}>Scanners, mills, printers and furnaces. Pick one and we will show it to you in your office.</p>
      {categories.map((c) => {
        const mine = machines.filter((m) => m.category.slug === c.slug);
        return (
          <section key={c.id} aria-labelledby={c.slug} className="grid gap-x-14 gap-y-4 border-t border-line py-10 lg:grid-cols-[1fr_1.6fr] lg:py-14">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <h2 id={c.slug} className="text-title"><Link href={`/equipment/${c.slug}`} className="hover:underline hover:decoration-2 hover:underline-offset-8">{c.name}</Link></h2>
              <p className="mt-3 max-w-[24rem] text-muted">{c.blurb}</p>
            </div>
            {mine.length ? (
              <ul className="divide-y divide-line">
                {mine.map((p) => (
                  <li key={p.id} className="py-6 first:lg:pt-0 last:lg:pb-0">
                    <Link href={p.href} className="group grid grid-cols-[7rem_1fr] items-center gap-x-5 rounded-2xl sm:grid-cols-[13rem_1fr] sm:gap-x-9">
                      <span className="aspect-square rounded-2xl bg-tint/60 p-[10%] transition-colors duration-300 group-hover:bg-tint">
                        <ViewTransition name={`product-${p.id}`} share="auto" default="none">
                          <span className="block size-full transition-transform duration-700 ease-out group-hover:scale-105"><ProductPicture product={p} className="size-full" /></span>
                        </ViewTransition>
                      </span>
                      <span>
                        <span className="block text-2xl tracking-tight group-hover:underline group-hover:underline-offset-4 sm:text-3xl">{p.name}</span>
                        <span className="mt-1 block text-ink/80 sm:text-lg">{p.tagline}</span>
                        <span className="mt-3 block text-muted">{priceText(p) ?? "Price on request"}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="text-muted">Nothing is listed here right now.</p>}
          </section>
        );
      })}
    </div>
  );
}
