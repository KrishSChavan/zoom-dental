import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { getContent } from "@/lib/content";

export const metadata: Metadata = { title: "Contact" };

export default async function ContactPage() {
  const { contact: c } = await getContent();
  const address = `${c.address1}${c.address2 && `, ${c.address2}`}, ${c.city}, ${c.state} ${c.zip}`;
  const row = "grid gap-x-10 gap-y-1 border-t border-line py-7 sm:grid-cols-[10rem_1fr] sm:items-baseline";
  const big = "text-2xl tracking-tight wrap-anywhere sm:text-4xl";
  const link = "underline decoration-ink/25 decoration-1 underline-offset-8 hover:decoration-blue";
  return (
    <div className="wrap pt-14 sm:pt-20">
      <h1 className="enter text-display mb-14">Contact</h1>
      <dl>
        <div className={row}><dt className="text-muted">Phone</dt><dd className={big}><a className={link} href={`tel:${c.phone.replace(/[^\d+]/g, "")}`}>{c.phone}</a></dd></div>
        <div className={row}><dt className="text-muted">Email</dt><dd className={big}><a className={link} href={`mailto:${c.email}`}>{c.email}</a></dd></div>
        <div className={row}>
          <dt className="text-muted">Address</dt>
          <dd className={big}>
            {c.address1}{c.address2 && `, ${c.address2}`}<br />{c.city}, {c.state} {c.zip}<br />
            <a className="inline-flex min-h-11 items-center text-base tracking-normal text-blue underline underline-offset-4" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`} target="_blank" rel="noreferrer">Get directions</a>
          </dd>
        </div>
        <div className={row}><dt className="text-muted">Hours</dt><dd className={big}>{c.hours.replace(/(\d) ?([AP]M)\b/gi, "$1\u00a0$2")}</dd></div>
      </dl>
      <div className="border-t border-line pt-8 sm:pl-50">
        <p className="mb-5 text-lg">Want to see a machine run? We bring it to your office.</p>
        <ButtonLink href="/demo" size="lg">Book a demo</ButtonLink>
      </div>
    </div>
  );
}
