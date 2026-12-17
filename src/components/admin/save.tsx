"use client";

import { useState, useTransition } from "react";
import { useUnsaved } from "./leave-guard";
import { Button } from "@/components/ui/button";
import { CheckIcon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/providers";

type Done = { ok: true } | { ok: false; error: string };
type Action = () => Promise<Done>;
const attempt = (work: Action) => work().catch((): Done => ({ ok: false, error: "No connection. Try again." }));

/**
 * Runs a one-click admin change and reports it in a toast, with Undo when there is a way back.
 * An open dialog makes toasts unclickable, so dialogs show `error` themselves.
 */
export function useRun() {
  const [busy, start] = useTransition();
  const [error, setError] = useState<string>();
  const toast = useToast();
  const run = (work: Action, done: string, opts: { undo?: Action; after?: () => void } = {}) => start(async () => {
    const r = await attempt(work);
    setError(r.ok ? undefined : r.error);
    if (!r.ok) return toast(r.error, { bad: true });
    const { undo } = opts;
    toast(done, { undo: undo && (() => run(undo, "Undone")) });
    opts.after?.();
  });
  return { busy, run, error };
}

/** State for a form that saves on its own: what changed, whether it is saved, and what went wrong. */
export function useSaved<T>(initial: T, action: (value: T) => Promise<Done>) {
  const [value, setValue] = useState(initial);
  const [base, setBase] = useState(initial);
  const [state, setState] = useState<{ saved?: boolean; error?: string }>({});
  const [busy, start] = useTransition();
  const dirty = JSON.stringify(value) !== JSON.stringify(base);
  useUnsaved(dirty);
  return {
    value, busy, ...state, dirty,
    set: (next: T) => { setValue(next); setState({}); },
    save: () => start(async () => {
      const r = await attempt(() => action(value));
      if (r.ok) setBase(value);
      setState(r.ok ? { saved: true } : { error: r.error });
    }),
  };
}

export type SaveState = { dirty: boolean; busy: boolean; saved?: boolean; error?: string };

export function SaveRow({ label, form, invalid }: { label: string; form: SaveState; invalid?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <Button type="submit" busy={form.busy} disabled={!form.dirty}>{form.busy ? "Saving" : label}</Button>
      <p role="status" className="text-[0.9375rem]">
        {form.error ? <span className="text-bad">{form.error}</span>
          : invalid ? <span className="text-bad">Fix the parts marked in red, then save.</span>
          : form.dirty ? <span className="text-muted">Not saved yet</span>
          : form.saved && <span className="flex items-center gap-1.5 text-good"><CheckIcon />Saved</span>}
      </p>
    </div>
  );
}
