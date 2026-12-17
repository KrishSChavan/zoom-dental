import type { CatalogProduct } from "@/lib/catalog";
import { priceText } from "@/lib/format";
import { EquipmentActions } from "./equipment-actions";
import { ProductBack } from "./shop-back";
import { Gallery } from "./shop-gallery";
import { Specs } from "./shop-specs";
import { VariantForm } from "./variant-form";

export function EquipmentMachine({ product: p, categories }: { product: CatalogProduct; categories: Record<string, string> }) {
  return (
    <div className="wrap pt-6">
      <ProductBack href={`/equipment/${p.category.slug}`} name={p.category.name} categories={categories} />
      <div className="mt-4 grid items-start gap-x-14 gap-y-8 lg:grid-cols-[1.15fr_1fr]">
        <Gallery product={p} />
        <div className="lg:pt-6">
          <h1 className="enter text-display">{p.name}</h1>
          <p className="enter mt-4 text-2xl tracking-tight text-ink/80">{p.tagline}</p>
          <p className="mt-6 max-w-[34rem] text-lg whitespace-pre-line">{p.description}</p>
          {!p.canBuy && <p className="mt-6 text-2xl tracking-tight">{priceText(p) ?? "Price on request"}</p>}
          <div className="mt-8"><EquipmentActions product={p} /></div>
          <p className="mt-3 text-sm text-muted">We bring the machine to your office.</p>
          {p.canBuy && <div id="buy" className="mt-9 max-w-[34rem]"><VariantForm product={p} button="secondary" /></div>}
          {p.brochureUrl && <a href={p.brochureUrl} target="_blank" rel="noreferrer" className="mt-5 inline-flex min-h-11 items-center font-medium text-blue underline underline-offset-4">Open the brochure</a>}
        </div>
      </div>
      <div className="mt-20 grid items-start gap-x-14 gap-y-14 lg:grid-cols-[1.15fr_1fr]">
        {p.highlights.length > 0 && (
          <section>
            <h2 className="text-2xl tracking-tight">Highlights</h2>
            <ul className="mt-5 border-t border-line">
              {p.highlights.map((h) => <li key={h} className="reveal border-b border-line py-4 text-xl">{h}</li>)}
            </ul>
          </section>
        )}
        {p.specs.length > 0 && <Specs specs={p.specs} />}
      </div>
    </div>
  );
}
