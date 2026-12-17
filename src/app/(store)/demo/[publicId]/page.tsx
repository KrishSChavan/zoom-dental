import { asc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductPicture } from "@/components/art";
import { demoLength, telHref } from "@/components/store/demo-text";
import { ButtonLink } from "@/components/ui/button";
import { db } from "@/db";
import { demoBookingProducts, demoBookings, productImages, products } from "@/db/schema";
import type { DemoStatus } from "@/lib/bookings";
import { getContent } from "@/lib/content";
import { formatLongDate, formatTime } from "@/lib/time";

export const metadata: Metadata = { title: "Your demo", robots: { index: false, follow: false } };

const STATUS: Record<DemoStatus, { heading: string; status: string; next: string }> = {
  requested: { heading: "We have your demo request", status: "Requested, not confirmed yet", next: "We will call or email to confirm this time. It is held for you until then." },
  confirmed: { heading: "Your demo is confirmed", status: "Confirmed", next: "We will come to the address below at this time." },
  completed: { heading: "This demo is complete", status: "Completed", next: "Thank you for having us. Call with any questions about what you saw." },
  cancelled: { heading: "This demo was cancelled", status: "Cancelled", next: "This time is no longer held for you. You can book another one." },
};

export default async function DemoBookingPage({ params }: PageProps<"/demo/[publicId]">) {
  const { publicId } = await params;
  const [b] = await db.select().from(demoBookings).where(eq(demoBookings.publicId, publicId));
  if (!b) notFound();
  // Read directly, not through the catalog: a machine hidden later still belongs on this page.
  const rows = await db.select({ id: products.id, name: products.name, art: products.art, image: productImages.url })
    .from(demoBookingProducts)
    .innerJoin(products, eq(products.id, demoBookingProducts.productId))
    .leftJoin(productImages, eq(productImages.productId, products.id))
    .where(eq(demoBookingProducts.bookingId, b.id))
    .orderBy(asc(products.sort), asc(products.name), asc(productImages.sort), asc(productImages.id));
  const machines = rows.filter((r, i) => rows.findIndex((x) => x.id === r.id) === i);
  const { contact } = await getContent();
  const { heading, status, next } = STATUS[b.status];
  const a = b.address;

  return (
    <div className="wrap pt-12 sm:pt-16">
      <h1 className="enter text-title max-w-[26ch]">{heading}</h1>
      <p className="enter mt-4 max-w-[36rem] text-lg text-ink/80">{next}</p>

      <div className="mt-12 grid items-start gap-x-16 gap-y-8 lg:grid-cols-[1.15fr_1fr]">
        <dl className="border-t border-line">
          <Row label="Status">{status}</Row>
          <Row label="When">
            <span className="block text-2xl tracking-tight">{formatLongDate(b.startsAt)}</span>
            {formatTime(b.startsAt)} to {formatTime(b.endsAt)}, Miami time <span className="whitespace-nowrap">({demoLength((b.endsAt.getTime() - b.startsAt.getTime()) / 60_000)})</span>
          </Row>
          <Row label="Where">{b.practice}<br />{a.line1}{a.line2 && `, ${a.line2}`}<br />{a.city}, {a.state} {a.zip}</Row>
          {b.customerNote && <Row label="Your note"><span className="wrap-anywhere whitespace-pre-line">{b.customerNote}</span></Row>}
        </dl>
        <section aria-labelledby="machines-heading">
          <h2 id="machines-heading" className="border-line font-normal text-muted lg:border-t lg:pt-5">Equipment to see</h2>
          <ul className="mt-4 grid gap-3">
            {machines.map((m) => (
              <li key={m.id} className="flex items-center gap-5">
                <span className="size-24 shrink-0 rounded-lg bg-tint p-2"><ProductPicture product={m} className="size-full" /></span>
                <span className="text-xl tracking-tight">{m.name}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="mt-12 max-w-[36rem]">
        {(b.status === "requested" || b.status === "confirmed") && <p>Save the link to this page. It always shows the latest status. To change or cancel, call <a className="whitespace-nowrap text-blue underline underline-offset-4" href={telHref(contact.phone)}>{contact.phone}</a>.</p>}
        {b.status === "completed" && <p>Call <a className="whitespace-nowrap text-blue underline underline-offset-4" href={telHref(contact.phone)}>{contact.phone}</a> for a quote.</p>}
        <div className="mt-6">
          {b.status === "cancelled" ? <ButtonLink href="/demo">Book another demo</ButtonLink> : <ButtonLink href="/shop" variant="secondary">Shop supplies</ButtonLink>}
        </div>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-x-6 gap-y-1 border-b border-line py-5 sm:grid-cols-[8rem_1fr]">
      <dt className="text-muted">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
