"use client";

import { useEffect } from "react";
import { Wordmark } from "@/components/store/header";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main className="wrap py-5">
      <title>Page did not load | Zoom Dental</title>
      {/* Plain link: a full page load is the safest way out of a broken page. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" aria-label="Zoom Dental home" className="inline-block py-2"><Wordmark /></a>
      <h1 className="text-display mt-[14vh] max-w-[12ch]">This page did not load</h1>
      <p className="mt-6 max-w-[34rem] text-xl text-ink/80">The problem is on our side. Try again in a moment.</p>
      <div className="mt-9"><Button size="lg" onClick={retry}>Try again</Button></div>
    </main>
  );
}
