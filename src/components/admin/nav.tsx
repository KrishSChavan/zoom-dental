"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { logout } from "@/app/admin/login/actions";
import { cx } from "@/components/ui/cx";

const LINKS = [
  ["/admin", "Today"], ["/admin/products", "Products"], ["/admin/inventory", "Inventory"], ["/admin/demos", "Demos"],
  ["/admin/carts", "Carts"], ["/admin/orders", "Orders"], ["/admin/content", "Site content"],
] as const;

export function AdminNav() {
  const path = usePathname();
  const nav = useRef<HTMLElement>(null);
  // On phones the links scroll sideways, so bring the current one into view.
  useEffect(() => {
    const on = nav.current?.querySelector<HTMLElement>("[aria-current]");
    if (on) nav.current!.scrollLeft = on.offsetLeft - 16;
  }, [path]);
  return (
    <nav ref={nav} aria-label="Admin" className="relative flex gap-1 overflow-x-auto lg:flex-col">
      {LINKS.map(([href, name]) => {
        const on = href === "/admin" ? path === href : path.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={on ? "page" : undefined} className={cx("relative rounded-lg px-3.5 py-2.5 whitespace-nowrap transition-colors", on ? "text-white" : "hover:bg-ink/6")}>
            {on && <motion.span layoutId="admin-nav" className="absolute inset-0 rounded-lg bg-ink" />}
            <span className="relative">{name}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function SignOut() {
  return <form action={logout}><button className="px-3.5 py-2 text-muted hover:text-ink hover:underline">Sign out</button></form>;
}
