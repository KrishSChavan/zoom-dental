import type { Metadata } from "next";
import Link from "next/link";
import { LeaveGuard } from "@/components/admin/leave-guard";
import { AdminNav, SignOut } from "@/components/admin/nav";
import { Wordmark } from "@/components/store/header";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: { default: "Admin", template: "%s | Zoom Dental admin" } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin(); // each page checks too, since layouts do not re-run on every navigation
  return (
    <div className="lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="sticky top-0 z-30 border-b border-line bg-paper px-4 py-3 lg:flex lg:h-dvh lg:flex-col lg:border-r lg:border-b-0 lg:px-4 lg:py-7">
        <div className="mb-2 flex items-center justify-between lg:mb-8 lg:px-3.5">
          <Link href="/admin" aria-label="Admin home"><Wordmark height={32} /></Link>
          <span className="flex items-center text-sm lg:hidden"><Link href="/" target="_blank" className="px-3.5 py-2 text-muted hover:text-ink hover:underline">View site</Link><SignOut /></span>
        </div>
        <AdminNav />
        <div className="mt-auto hidden text-[0.9375rem] lg:block">
          <Link href="/" target="_blank" className="block px-3.5 py-2 text-muted hover:text-ink hover:underline">View the site</Link>
          <SignOut />
        </div>
      </aside>
      <main id="main" className="min-w-0 px-5 py-8 lg:px-12 lg:py-10"><div className="mx-auto max-w-6xl"><LeaveGuard>{children}</LeaveGuard></div></main>
    </div>
  );
}
