import Link from "next/link";
import { ArrowLeft } from "@/components/ui/icons";

/** Link to the list this page came from. */
export const BackLink = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Link href={href} className="group inline-flex min-h-11 items-center gap-2 text-muted hover:text-ink">
    <span className="transition-transform duration-300 ease-out group-hover:-translate-x-1"><ArrowLeft /></span>{children}
  </Link>
);
