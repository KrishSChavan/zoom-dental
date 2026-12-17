import Link from "next/link";
import { CartProvider } from "@/components/store/cart-context";
import { CartDrawer } from "@/components/store/cart-parts";
import { Header, Wordmark } from "@/components/store/header";
import { getMyCart } from "@/lib/cart-cookie";
import { getCategories } from "@/lib/catalog";
import { getContent } from "@/lib/content";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [cart, equipment, { announcement, contact: c }] = await Promise.all([getMyCart(), getCategories("equipment"), getContent()]);
  return (
    <CartProvider initial={cart}>
      <a href="#main" className="sr-only z-50 rounded-lg bg-white px-4 py-3 focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to content</a>
      {announcement.on && announcement.text && <p className="bg-ink px-5 py-2 text-center text-sm text-white">{announcement.text}</p>}
      <Header equipment={equipment.map(({ slug, name }) => ({ slug, name }))} />
      <main id="main" className="min-h-[70vh]">{children}</main>
      <footer className="mt-28 border-t border-line">
        <div className="wrap grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1.4fr]">
          <div><Wordmark /></div>
          <nav aria-label="Equipment"><ul className="grid gap-2">{equipment.map((e) => <li key={e.slug}><Link className="hover:underline" href={`/equipment/${e.slug}`}>{e.name}</Link></li>)}</ul></nav>
          <nav aria-label="More"><ul className="grid gap-2">{[["/shop", "Shop supplies"], ["/demo", "Book a demo"], ["/cart", "Cart"], ["/contact", "Contact"]].map(([h, n]) => <li key={h}><Link className="hover:underline" href={h}>{n}</Link></li>)}</ul></nav>
          <address className="grid gap-2 not-italic">
            <a className="text-xl hover:underline" href={`tel:${c.phone.replace(/[^\d+]/g, "")}`}>{c.phone}</a>
            <a className="hover:underline" href={`mailto:${c.email}`}>{c.email}</a>
            <span className="text-muted">{c.address1}{c.address2 && `, ${c.address2}`}<br />{c.city}, {c.state} {c.zip}<br />{c.hours}</span>
          </address>
        </div>
      </footer>
      <CartDrawer phone={c.phone} />
    </CartProvider>
  );
}
