import Link from "next/link";
import { cx } from "@/components/ui/cx";

/** Top of every admin page: what this is, one line on how to use it, one main action. */
export function PageHead({ title, hint, action, back }: { title: string; hint?: string; action?: React.ReactNode; back?: { href: string; label: string } }) {
  return (
    <header className="enter mb-8">
      {back && <Link href={back.href} className="mb-3 inline-block text-muted hover:text-ink hover:underline">Back to {back.label}</Link>}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-title">{title}</h1>{hint && <p className="mt-2 max-w-[60ch] text-muted">{hint}</p>}</div>
        {action}
      </div>
    </header>
  );
}

/** White panel with an optional heading. Solid, never glass: this is for reading and typing. */
export function Panel({ title, hint, action, children, className, flush }: { title?: string; hint?: string; action?: React.ReactNode; children: React.ReactNode; className?: string; flush?: boolean }) {
  return (
    <section className={cx("overflow-hidden rounded-xl border border-line bg-white", className)}>
      {title && <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4"><div><h2 className="text-lg">{title}</h2>{hint && <p className="text-sm text-muted">{hint}</p>}</div>{action}</div>}
      <div className={flush ? undefined : "p-5"}>{children}</div>
    </section>
  );
}

/** Table styles. Wrap in <TableScroll> so wide tables scroll inside the panel on phones. */
export const TableScroll = ({ children }: { children: React.ReactNode }) => <div className="overflow-x-auto">{children}</div>;
export const table = "w-full border-collapse text-left [&_th]:border-b [&_th]:border-line [&_th]:px-5 [&_th]:py-3 [&_th]:text-sm [&_th]:font-medium [&_th]:text-muted [&_th]:whitespace-nowrap [&_td]:border-b [&_td]:border-line [&_td]:px-5 [&_td]:py-3 [&_tr:last-child_td]:border-b-0";

const LABELS: Record<string, string> = {
  requested: "New request", confirmed: "Confirmed", completed: "Completed", cancelled: "Cancelled", open: "Open",
  unpaid: "Not paid", awaiting_transfer: "Waiting for wire", processing: "ACH clearing", under_review: "Under review", paid: "Paid",
  partially_paid: "Part paid", failed: "Payment failed", returned: "Payment returned", partially_refunded: "Part refunded", refunded: "Refunded",
  unfulfilled: "To prepare", ready_for_pickup: "Ready for pickup", picked_up: "Picked up", shipped: "Shipped", delivered: "Delivered",
};
export const statusLabel = (s: string) => LABELS[s] ?? s;

/** Plain-language status. Blue needs the owner, green is done, red is a problem. */
export function Status({ value }: { value: string }) {
  const tone = ["requested", "awaiting_transfer", "unfulfilled", "under_review", "partially_paid"].includes(value) ? "bg-blue"
    : ["paid", "confirmed", "completed", "picked_up", "delivered"].includes(value) ? "bg-good"
    : ["failed", "returned"].includes(value) ? "bg-bad" : "bg-muted/60";
  return <span className="inline-flex items-center gap-2 whitespace-nowrap"><span className={cx("size-2 rounded-full", tone)} aria-hidden="true" />{statusLabel(value)}</span>;
}

export const Empty = ({ children }: { children: React.ReactNode }) => <p className="px-5 py-10 text-muted">{children}</p>;
