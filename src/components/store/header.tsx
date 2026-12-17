"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ButtonLink } from "@/components/ui/button";
import { cx } from "@/components/ui/cx";
import { Dialog } from "@/components/ui/dialog";
import { BagIcon, MenuIcon } from "@/components/ui/icons";
import { RollingNumber } from "@/components/ui/rolling-number";
import { useCart } from "./cart-context";

export function Wordmark({ height = 40 }: { height?: number }) {
  // eslint-disable-next-line @next/next/no-img-element -- small fixed logo file
  return <img src="/logo.png" alt="Zoom Dental" width={Math.round(height * 237 / 77)} height={height} className="mix-blend-multiply" style={{ height, width: "auto" }} />;
}

export function Header({ equipment }: { equipment: { slug: string; name: string }[] }) {
  const path = usePathname();
  const { cart, setOpen } = useCart();
  const [menu, setMenu] = useState(false);
  const links = [...equipment.map((c) => ({ href: `/equipment/${c.slug}`, name: c.name })), { href: "/shop", name: "Shop supplies" }];
  const count = cart?.count ?? 0;
  return (
    <>
      <header className="glass glass-dense sticky top-0 z-40" style={{ position: "sticky" }}>
        <div className="wrap flex h-17 items-center gap-8">
          <Link href="/" aria-label="Zoom Dental home" className="block py-2"><Wordmark /></Link>
          <nav aria-label="Main" className="hidden flex-1 gap-1 lg:flex">
            {links.map((l) => {
              const on = path === l.href || path.startsWith(`${l.href}/`);
              return (
                <Link key={l.href} href={l.href} aria-current={on ? "page" : undefined} className="group relative px-3 py-2.5">
                  {l.name}
                  <span className={cx("absolute inset-x-3 bottom-1.5 h-px origin-left bg-ink transition-transform duration-300 ease-out", on ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100")} />
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-1 sm:gap-3">
            <ButtonLink href="/demo" size="sm" className="max-sm:hidden">Book a demo</ButtonLink>
            <button type="button" onClick={() => setOpen(true)} aria-label={`Open cart, ${count} ${count === 1 ? "item" : "items"}`} className="relative grid size-11 place-items-center rounded-full transition-colors hover:bg-ink/8">
              <BagIcon />
              {/* Stays in the page when empty, so the first item rolls in too. */}
              <RollingNumber value={count} text={count > 99 ? "99+" : String(count)} className={cx("absolute top-0.5 right-0 h-5 min-w-5 rounded-full bg-blue px-1 text-xs font-semibold text-white", count === 0 && "invisible")} />
            </button>
            <button type="button" onClick={() => setMenu(true)} aria-label="Open menu" className="grid size-11 place-items-center rounded-full transition-colors hover:bg-ink/8 lg:hidden"><MenuIcon /></button>
          </div>
        </div>
      </header>
      <Dialog side="right" open={menu} onClose={() => setMenu(false)} title="Menu" footer={<ButtonLink href="/demo" size="lg" className="w-full" onClick={() => setMenu(false)}>Book a demo</ButtonLink>}>
        <nav aria-label="Mobile">
          {[...links, { href: "/contact", name: "Contact" }].map((l) => <Link key={l.href} href={l.href} onClick={() => setMenu(false)} className="block border-b border-ink/10 py-4 text-2xl">{l.name}</Link>)}
        </nav>
      </Dialog>
    </>
  );
}
