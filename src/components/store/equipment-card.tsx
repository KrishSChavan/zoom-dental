import Link from "next/link";
import { ProductPicture } from "@/components/art";
import { Glass } from "@/components/ui/glass";
import { ArrowRight } from "@/components/ui/icons";
import type { CatalogProduct } from "@/lib/catalog";
import { priceText } from "@/lib/format";

/** Glass card for the carousel. What is behind it shows through, so keep the card itself quiet. */
export function EquipmentCard({ product: p }: { product: CatalogProduct }) {
  return (
    <Glass className="group h-full transition-transform duration-500 ease-out hover:-translate-y-1.5">
      <Link href={p.href} draggable={false} className="flex h-full flex-col p-6 outline-offset-0">
        <div className="mx-auto aspect-square w-[78%] transition-transform duration-700 ease-out group-hover:scale-105"><ProductPicture product={p} className="size-full" /></div>
        <div className="mt-4 flex items-end justify-between gap-4">
          <div>
            <h3 className="text-2xl tracking-tight">{p.name}</h3>
            <p className="text-ink/80">{p.tagline}</p>
            <p className="mt-2 text-sm text-ink/80">{priceText(p) ?? "Price on request"}</p>
          </div>
          <span className="mb-1 transition-transform duration-300 ease-out group-hover:translate-x-1"><ArrowRight /></span>
        </div>
      </Link>
    </Glass>
  );
}
