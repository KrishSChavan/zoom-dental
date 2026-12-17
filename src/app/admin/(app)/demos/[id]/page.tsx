import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DemoActions, DemoNote } from "@/components/admin/demo-actions";
import { PageHead, Panel, Status } from "@/components/admin/parts";
import { demoBookings } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { getOpenDays } from "@/lib/bookings";
import { formatLongDate, formatTime } from "@/lib/time";
import { loadDemos } from "../data";

export const metadata: Metadata = { title: "Demo" };

const link = "text-blue underline underline-offset-4";

export default async function DemoPage({ params }: PageProps<"/admin/demos/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const [d] = /^\d{1,9}$/.test(id) ? await loadDemos(eq(demoBookings.id, Number(id))) : [];
  if (!d) notFound();
  const live = d.status === "requested" || d.status === "confirmed";
  const days = live ? await getOpenDays({ forAdmin: true, exceptId: d.id }) : [];
  const a = d.address;
  const address = `${a.line1}${a.line2 ? `, ${a.line2}` : ""}, ${a.city}, ${a.state} ${a.zip}`;
  const subject = encodeURIComponent(`Your demo on ${formatLongDate(d.startsAt)}`);

  return (
    <>
      <PageHead title={d.practice} back={{ href: "/admin/demos", label: "demos" }} />
      <Panel className="mb-6">
        <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3">
          <div>
            <p className="text-xl font-medium">{formatLongDate(d.startsAt)}</p>
            <p className="text-lg text-muted">{formatTime(d.startsAt)} to {formatTime(d.endsAt)}, Miami time</p>
          </div>
          <Status value={d.status} />
        </div>
        <div className="mt-6"><DemoActions id={d.id} name={d.name} status={d.status} startsAt={d.startsAt.toISOString()} started={d.startsAt < new Date()} days={days} /></div>
      </Panel>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Panel>
          <dl className="grid gap-5 [&_dt]:text-sm [&_dt]:text-muted">
            <div><dt>Contact</dt><dd className="font-medium">{d.name}</dd></div>
            <div><dt>Phone</dt><dd><a className={`${link} -my-1.5 inline-flex min-h-11 items-center`} href={`tel:${d.phone.replace(/[^\d+]/g, "")}`}>{d.phone}</a></dd></div>
            <div><dt>Email</dt><dd><a className={`${link} -my-1.5 inline-flex min-h-11 items-center break-all`} href={`mailto:${d.email}?subject=${subject}`}>{d.email}</a></dd></div>
            <div>
              <dt>Address</dt>
              <dd>{a.line1}{a.line2 && <><br />{a.line2}</>}<br />{a.city}, {a.state} {a.zip}</dd>
              <dd><a className={`${link} -my-1.5 inline-flex min-h-11 items-center`} target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`}>Open in Google Maps</a></dd>
            </div>
          </dl>
        </Panel>
        <Panel>
          <dl className="mb-6 grid gap-5 border-b border-line pb-6 [&_dt]:text-sm [&_dt]:text-muted">
            <div><dt>{d.machines.length === 1 ? "Machine to bring" : "Machines to bring"}</dt><dd className="font-medium">{d.machines.length ? d.machines.map((m) => <span key={m} className="block">{m}</span>) : "The machine was removed from the site. Ask the customer."}</dd></div>
            <div><dt>Note from the customer</dt><dd className="break-words whitespace-pre-line">{d.customerNote || "None"}</dd></div>
          </dl>
          <DemoNote id={d.id} note={d.adminNote} />
        </Panel>
      </div>
    </>
  );
}
