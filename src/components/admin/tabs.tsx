import Link from "next/link";
import { cx } from "@/components/ui/cx";

/** Filter links above a list. The choice lives in the address, so Back and reload keep it. */
export function Tabs({ label, tabs, current }: { label: string; tabs: { id: string; name: string; href: string }[]; current: string | null }) {
  return (
    <nav aria-label={label} className="flex gap-6 overflow-x-auto border-b border-line">
      {tabs.map((t) => (
        <Link key={t.id} href={t.href} scroll={false} aria-current={t.id === current ? "page" : undefined}
          className={cx("flex min-h-11 items-center border-b-2 font-medium whitespace-nowrap -outline-offset-2 transition-colors", t.id === current ? "border-blue" : "border-transparent text-muted hover:text-ink")}>
          {t.name}
        </Link>
      ))}
    </nav>
  );
}
