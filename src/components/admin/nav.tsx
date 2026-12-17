"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { logout } from "@/app/admin/login/actions";
import { cx } from "@/components/ui/cx";

const LINKS = [
  ["/admin", "Today"], ["/admin/products", "Products"], ["/admin/inventory", "Inventory"], ["/admin/demos", "Demos"],
  ["/admin/carts", "Carts"], ["/admin/orders", "Orders"], ["/admin/content", "Site content"],
] as const;

export function AdminNav() {
  const path = usePathname();
  const nav = useRef<HTMLElement>(null);
  const [more, setMore] = useState({ before: false, after: false });
  // On phones the links scroll sideways. Center the current one so a neighbor shows on each side,
  // and fade the edge that has more, so the row does not look complete when it is not.
  useEffect(() => {
    const n = nav.current!;
    const on = n.querySelector<HTMLElement>("[aria-current]");
    if (on) n.scrollLeft = on.offsetLeft - (n.clientWidth - on.offsetWidth) / 2;
    const measure = () => setMore({ before: n.scrollLeft > 1, after: n.scrollLeft + n.clientWidth < n.scrollWidth - 1 });
    const resize = new ResizeObserver(measure);
    resize.observe(n);
    n.addEventListener("scroll", measure, { passive: true });
    return () => { resize.disconnect(); n.removeEventListener("scroll", measure); };
  }, [path]);
  const fade = more.before || more.after
    ? `linear-gradient(to right, ${more.before ? "transparent, #000 3rem" : "#000"}, ${more.after ? "#000 calc(100% - 3rem), transparent" : "#000"})` : undefined;
  return (
    <nav ref={nav} aria-label="Admin" className="relative flex gap-1 overflow-x-auto lg:flex-col" style={{ maskImage: fade }}>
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
