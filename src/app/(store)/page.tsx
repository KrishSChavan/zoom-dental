import Link from "next/link";
import { Art, MilledDisc, ProductPicture } from "@/components/art";
import { EquipmentCard } from "@/components/store/equipment-card";
import { ProductTile } from "@/components/store/product-tile";
import { ButtonLink } from "@/components/ui/button";
import { Carousel } from "@/components/ui/carousel";
import { getCategories, getConsumables, getProductsByIds } from "@/lib/catalog";
import { getContent } from "@/lib/content";

const CATEGORY_ART: Record<string, string> = { scanners: "wand", mills: "mill-large", "3d-printers": "printer", furnaces: "furnace" };

export default async function Home() {
  const { hero, featured, pickup, contact } = await getContent();
  const [categories, supplies, shown, heroList] = await Promise.all([
    getCategories("equipment"), getConsumables(), getProductsByIds(featured.productIds), getProductsByIds(hero.productId ? [hero.productId] : []),
  ]);
  // Something switched to Supplies since it was chosen does not belong in these spots.
  const star = heroList.find((p) => p.type === "equipment");
  const machines = shown.filter((p) => p.type === "equipment");
  const picks = [...supplies].sort((a, b) => Number(b.inStock) - Number(a.inStock)).slice(0, 4);

  return (
    <>
      <section className="relative overflow-clip pb-20">
        {/* Fades the disc out above the section edge instead of cutting it off. */}
        {/* One disc behind both the headline and the carousel, so the glass has something to bend. */}
        <div className="pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_bottom,black_calc(100%-10rem),transparent)]" aria-hidden="true">
          <div className="absolute top-[calc(100%-34rem)] -right-[45vw] w-[170vw] sm:top-[30rem] sm:-right-[30vw] sm:w-[120vw] lg:top-[7rem] lg:-right-[18vw] lg:w-[84vw] 2xl:top-[4rem]">
            <MilledDisc className="spin-slow w-full" />
          </div>
        </div>
        <div className="wrap relative grid items-center gap-6 pt-14 pb-20 sm:pt-20 lg:min-h-[35rem] lg:grid-cols-[1.15fr_1fr]">
          <div>
            <h1 className="enter text-display max-w-[11ch]">{hero.heading}</h1>
            {hero.body && <p className="enter mt-7 max-w-[34rem] text-xl text-ink/80" style={{ "--delay": "0.08s" } as React.CSSProperties}>{hero.body}</p>}
            <div className="enter mt-9 flex flex-wrap gap-3" style={{ "--delay": "0.16s" } as React.CSSProperties}>
              <ButtonLink href={star ? `/demo?product=${star.slug}` : "/demo"} size="lg">Book a demo</ButtonLink>
              <ButtonLink href="/shop" size="lg" variant="secondary">Shop supplies</ButtonLink>
            </div>
          </div>
          {star && (
            <Link href={star.href} aria-label={`See ${star.name}`} className="enter mx-auto w-[min(34rem,86%)] drop-shadow-[0_40px_40px_rgb(14_21_25/0.22)]" style={{ "--delay": "0.12s" } as React.CSSProperties}>
              <ProductPicture product={star} className="w-full" />
            </Link>
          )}
        </div>
        {machines.length > 0 && (
          <div className="relative">
            <Carousel label={featured.heading} heading={<h2 className="text-title">{featured.heading}</h2>} itemClassName="w-[min(21rem,80vw)]">
              {machines.map((p) => <EquipmentCard key={p.id} product={p} />)}
            </Carousel>
          </div>
        )}
      </section>

      <section className="wrap pt-12" aria-labelledby="equipment-heading">
        <h2 id="equipment-heading" className="sr-only">Equipment</h2>
        <ul className="border-t border-line">
          {categories.map((c) => (
            <li key={c.id} className="reveal border-b border-line">
              <Link href={`/equipment/${c.slug}`} className="group grid items-center gap-x-10 gap-y-1 py-6 sm:grid-cols-[1fr_1fr_9rem]">
                <span className="text-title transition-transform duration-500 ease-out group-hover:translate-x-3">{c.name}</span>
                <span className="max-w-[26rem] text-muted">{c.blurb}</span>
                <span className="hidden transition-transform duration-500 ease-out group-hover:scale-115 sm:block"><Art kind={CATEGORY_ART[c.slug] ?? "box"} className="size-32" /></span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="wrap pt-28" aria-labelledby="supplies-heading">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <h2 id="supplies-heading" className="text-title max-w-[16ch]">Restock what you run through</h2>
          <Link href="/shop" className="font-medium text-blue underline underline-offset-4">All supplies</Link>
        </div>
        <div className="grid grid-cols-2 gap-x-5 gap-y-12 lg:grid-cols-4">{picks.map((p) => <div key={p.id} className="reveal"><ProductTile product={p} /></div>)}</div>
      </section>

      <section className="wrap pt-28">
        <div className="grid gap-8 border-t border-line pt-10 lg:grid-cols-[1.15fr_1fr]">
          <h2 className="text-title max-w-[14ch]">{pickup.heading}</h2>
          <div className="max-w-[34rem] text-lg">
            <p>{pickup.body}</p>
            <p className="mt-5 text-muted">{contact.address1}{contact.address2 && `, ${contact.address2}`}, {contact.city}, {contact.state} {contact.zip}<br />{contact.hours}</p>
          </div>
        </div>
      </section>
    </>
  );
}
