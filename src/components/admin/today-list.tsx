import Link from "next/link";
import { Panel } from "./parts";

/** One group on the Today page. Each row is a link to the place that deals with it. */
export function TodayList({ title, empty, more, children }: { title: string; empty: string; more?: { href: string; label: string }; children: React.ReactNode[] }) {
  return (
    <Panel title={title} flush action={more && <Link href={more.href} className="font-medium text-blue underline-offset-4 hover:underline">{more.label}</Link>}>
      {children.length ? <ul>{children}</ul> : <p className="px-5 py-4 text-muted">{empty}</p>}
    </Panel>
  );
}

export function TodayRow({ href, title, detail, side }: { href: string; title: React.ReactNode; detail: React.ReactNode; side: React.ReactNode }) {
  return (
    <li className="border-b border-line last:border-b-0">
      <Link href={href} className="flex items-start justify-between gap-5 px-5 py-3.5 outline-offset-[-3px] transition-colors hover:bg-paper">
        <div className="min-w-0"><p className="font-medium">{title}</p><p className="text-[0.9375rem] text-muted">{detail}</p></div>
        <div className="shrink-0 text-right">{side}</div>
      </Link>
    </li>
  );
}
