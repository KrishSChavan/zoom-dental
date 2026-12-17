import { asc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { AnnouncementForm, ContactForm, FeaturedForm, HeroForm, PickupForm } from "@/components/admin/content-forms";
import { PageHead, Panel } from "@/components/admin/parts";
import { db } from "@/db";
import { products } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { getContent } from "@/lib/content";

export const metadata: Metadata = { title: "Site content" };

export default async function ContentPage() {
  await requireAdmin();
  const c = await getContent();
  const machines = await db.select({ id: products.id, name: products.name, tagline: products.tagline, visible: products.visible })
    .from(products).where(eq(products.type, "equipment")).orderBy(asc(products.sort), asc(products.name));
  // A machine deleted since the last save is dropped here rather than shown as a blank row.
  const featured = { ...c.featured, productIds: c.featured.productIds.filter((id) => machines.some((m) => m.id === id)) };

  return (
    <>
      <PageHead title="Site content" hint="Change the words and featured machines on the site. Each part saves on its own and is live right away." />
      <Section title="Announcement" about="The line at the very top of every page." href="/"><AnnouncementForm value={c.announcement} /></Section>
      <Section title="Top of home page" about="The first thing visitors see." href="/"><HeroForm value={c.hero} machines={machines} /></Section>
      <Section title="Equipment carousel" about="The row of machines on the home page. Choose up to 12." href="/"><FeaturedForm value={featured} machines={machines} /></Section>
      <Section title="Contact and hours" about="Shown on the contact page, in the footer and on the home page." href="/contact"><ContactForm value={c.contact} /></Section>
      <Section title="Pickup" about="The note about picking up orders in Miami, near the end of the home page." href="/"><PickupForm value={c.pickup} /></Section>
    </>
  );
}

function Section({ title, about, href, children }: { title: string; about: string; href: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-x-10 gap-y-4 border-t border-line py-8 lg:grid-cols-[16rem_1fr]">
      <div>
        <h2 className="text-xl">{title}</h2>
        <p className="mt-1 text-muted">{about}</p>
        <a href={href} target="_blank" className="inline-flex min-h-11 items-center text-blue underline underline-offset-4">View it on the site<span className="sr-only">: {title}, opens in a new tab</span></a>
      </div>
      <Panel>{children}</Panel>
    </section>
  );
}
