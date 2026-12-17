import { ButtonLink } from "@/components/ui/button";

/** Also the body of the site-wide not found page, which adds its own logo and <main>. */
export default function NotFound() {
  return (
    <div className="wrap pt-[12vh]">
      <title>Page not found | Zoom Dental</title>
      <h1 className="enter text-display max-w-[12ch]">We can&apos;t find that page</h1>
      <p className="mt-6 max-w-[34rem] text-xl text-ink/80">The link may be old, or the item may no longer be listed.</p>
      <div className="mt-9 flex flex-wrap gap-3">
        <ButtonLink href="/shop" size="lg">Shop supplies</ButtonLink>
        <ButtonLink href="/equipment" size="lg" variant="secondary">See equipment</ButtonLink>
      </div>
    </div>
  );
}
