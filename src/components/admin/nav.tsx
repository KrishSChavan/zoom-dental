"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logout } from "@/app/admin/login/actions";
import { cx } from "@/components/ui/cx";

const LINKS = [
  ["/admin", "Today"], ["/admin/products", "Products"], ["/admin/inventory", "Inventory"], ["/admin/demos", "Demos"],
  ["/admin/carts", "Carts"], ["/admin/orders", "Orders"], ["/admin/content", "Site content"],
] as const;

export function AdminNav() {
  const path = usePathname();
  return (
    <nav aria-label="Admin" className="flex gap-1 overflow-x-auto lg:flex-col">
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
