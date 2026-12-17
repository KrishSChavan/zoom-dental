import Link from "next/link";
import { Wordmark } from "@/components/store/header";
import StoreNotFound from "./(store)/not-found";

/** For addresses that match nothing. Missing products use the store version, inside the normal header. */
export default function NotFound() {
  return (
    <main className="py-5">
      <div className="wrap"><Link href="/" aria-label="Zoom Dental home" className="inline-block py-2"><Wordmark /></Link></div>
      <StoreNotFound />
    </main>
  );
}
