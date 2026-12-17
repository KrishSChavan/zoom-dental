"use client";

import Link from "next/link";
import { cx } from "./cx";

const look = {
  primary: "bg-blue text-white hover:bg-blue-deep",
  secondary: "border border-ink/25 bg-white/60 text-ink hover:border-ink",
  danger: "border border-bad/40 bg-white text-bad hover:border-bad",
} as const;
const size = { md: "min-h-11 px-5", sm: "min-h-9 px-3.5 text-[0.9375rem]", lg: "min-h-13 px-7 text-[1.0625rem]" } as const;
type Look = { variant?: keyof typeof look; size?: keyof typeof size };

const classes = (v: keyof typeof look, s: keyof typeof size, extra?: string) => cx(
  "inline-flex items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap transition duration-200 ease-out active:scale-[0.97] disabled:opacity-45 disabled:active:scale-100",
  look[v], size[s], extra,
);

export function Button({ variant = "primary", size: s = "md", busy, className, children, disabled, type = "button", onClick, ...rest }:
  React.ComponentProps<"button"> & Look & { busy?: boolean }) {
  return (
    // While busy the button stays focusable (aria-disabled, not disabled), so keyboard focus is not lost.
    <button type={type} disabled={disabled} aria-disabled={busy || undefined} aria-busy={busy} className={classes(variant, s, cx(busy && "opacity-60", className))}
      onClick={(e) => { if (busy) e.preventDefault(); else onClick?.(e); }} {...rest}>
      {children}
    </button>
  );
}

export function ButtonLink({ variant = "primary", size: s = "md", className, ...rest }: React.ComponentProps<typeof Link> & Look) {
  return <Link className={classes(variant, s, className as string)} {...rest} />;
}
