"use client";

import { useId } from "react";
import { cx } from "./cx";

type Extra = { label: string; hint?: string; error?: string | null; hideLabel?: boolean; className?: string };

function Shell({ id, label, hint, error, hideLabel, className, children }: Extra & { id: string; children: React.ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={id} className={hideLabel ? "sr-only" : "mb-1.5 block font-medium"}>{label}</label>
      {children}
      {error ? <p id={`${id}-note`} className="mt-1.5 text-sm text-bad">{error}</p>
        : hint && <p id={`${id}-note`} className="mt-1.5 text-sm text-muted">{hint}</p>}
    </div>
  );
}
const aria = (id: string, p: Extra) => ({ id, "aria-invalid": !!p.error || undefined, "aria-describedby": p.error || p.hint ? `${id}-note` : undefined });

export function Field({ label, hint, error, hideLabel, className, inputClassName, ...rest }: Omit<React.ComponentProps<"input">, "className"> & Extra & { inputClassName?: string }) {
  const id = useId();
  const p = { label, hint, error, hideLabel, className };
  return <Shell id={id} {...p}><input className={cx("input", inputClassName)} {...aria(id, p)} {...rest} /></Shell>;
}

export function TextArea({ label, hint, error, hideLabel, className, ...rest }: Omit<React.ComponentProps<"textarea">, "className"> & Extra) {
  const id = useId();
  const p = { label, hint, error, hideLabel, className };
  return <Shell id={id} {...p}><textarea rows={4} className="input" {...aria(id, p)} {...rest} /></Shell>;
}

export function Select({ label, hint, error, hideLabel, className, children, ...rest }: Omit<React.ComponentProps<"select">, "className"> & Extra) {
  const id = useId();
  const p = { label, hint, error, hideLabel, className };
  return <Shell id={id} {...p}><select className="input" {...aria(id, p)} {...rest}>{children}</select></Shell>;
}

/** On/off setting. The label says what "on" means. */
export function Switch({ label, hint, hideLabel, checked, onChange, disabled }: { label: string; hint?: string; hideLabel?: boolean; checked: boolean; onChange: (on: boolean) => void; disabled?: boolean }) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-6">
      <div className={hideLabel ? "sr-only" : undefined}>
        <span id={id} className="font-medium">{label}</span>
        {hint && <p id={`${id}-hint`} className="text-sm text-muted">{hint}</p>}
      </div>
      <button
        type="button" role="switch" aria-checked={checked} aria-labelledby={id} aria-describedby={hint ? `${id}-hint` : undefined}
        disabled={disabled} onClick={() => onChange(!checked)}
        className={cx("relative mt-0.5 h-7 w-12 shrink-0 after:absolute after:-inset-2 rounded-full p-0.5 transition-colors duration-200 disabled:opacity-50", checked ? "bg-blue" : "bg-muted/60")}
      >
        <span className={cx("block size-6 rounded-full bg-white shadow transition-transform duration-300 ease-out", checked && "translate-x-5")} />
      </button>
    </div>
  );
}
