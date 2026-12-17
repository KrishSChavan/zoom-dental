"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { ArrowLeft } from "@/components/ui/icons";

/** Link to the list this page came from. */
export const BackLink = ({ href, children, onClick }: { href: string; children: React.ReactNode; onClick?: (e: React.MouseEvent) => void }) => (
  <Link href={href} onClick={onClick} className="group inline-flex min-h-11 items-center gap-2 text-muted hover:text-ink">
    <span className="transition-transform duration-300 ease-out group-hover:-translate-x-1"><ArrowLeft /></span>{children}
  </Link>
);

// The parts of the browser's Navigation API used here. TypeScript does not describe it yet.
type History = EventTarget & { currentEntry: { index: number } | null; entries(): { url: string }[] };
const browserHistory = () => (window as { navigation?: History }).navigation;

/**
 * The nearest earlier page of this site in the browser's history, and how many steps back it is.
 * Null if there is none: someone arrived straight here, or their browser cannot say.
 */
function previous() {
  const nav = browserHistory();
  if (!nav?.currentEntry) return null;
  const at = nav.currentEntry.index, entries = nav.entries();
  for (let i = at - 1; i >= 0; i--) {
    const url = new URL(entries[i].url);
    if (url.pathname !== location.pathname) return url.pathname.startsWith("/admin") ? null : { address: url.pathname + url.search, steps: i - at };
  }
  return null;
}
const subscribe = (changed: () => void) => {
  browserHistory()?.addEventListener("currententrychange", changed);
  return () => browserHistory()?.removeEventListener("currententrychange", changed);
};

/** What to call a page. `categories` maps each category's slug to its name. */
function pageName(address: string, categories: Record<string, string>) {
  const { pathname, searchParams } = new URL(address, location.origin);
  if (pathname === "/") return "Home";
  if (pathname === "/cart") return "Cart";
  if (pathname === "/shop") return categories[searchParams.get("category") ?? ""] ?? "All supplies";
  if (pathname === "/equipment") return "All equipment";
  return (pathname.startsWith("/equipment/") && categories[pathname.slice("/equipment/".length)]) || "Back";
}

/**
 * Back from a product to wherever the visitor was, with its filters and scroll position.
 * With nowhere to go back to, it leads to the product's category (`href`).
 */
export function ProductBack({ href, name, categories }: { href: string; name: string; categories: Record<string, string> }) {
  const from = useSyncExternalStore(subscribe, () => previous()?.address ?? "", () => "");
  if (!from) return <BackLink href={href}>{name}</BackLink>;
  return (
    <BackLink href={from} onClick={(e) => {
      const to = previous();
      // Opening in a new tab still follows the link.
      if (!to || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      history.go(to.steps);
    }}>{pageName(from, categories)}</BackLink>
  );
}
