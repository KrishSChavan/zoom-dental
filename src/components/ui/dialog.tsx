"use client";

import { useEffect, useId, useRef } from "react";
import { Button } from "./button";
import { cx } from "./cx";
import { CloseIcon } from "./icons";

/** Centered dialog, or a drawer from the right with side="right". Esc and outside clicks close it. */
export function Dialog({ open, onClose, title, children, footer, side, className }: {
  open: boolean; onClose: () => void; title: string; children: React.ReactNode; footer?: React.ReactNode; side?: "right"; className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  // Close on a click outside only if it also started outside, so selecting text never closes it.
  const downOutside = useRef(false);
  useEffect(() => {
    const d = ref.current;
    if (open && !d?.open) d?.showModal();
    if (!open && d?.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref} aria-labelledby={id} onClose={onClose}
      onPointerDown={(e) => { downOutside.current = e.target === e.currentTarget; }}
      onClick={(e) => { if (downOutside.current && e.target === e.currentTarget) onClose(); }}
      className={cx("sheet p-0", side === "right"
        ? "sheet-right glass glass-dense w-[min(27rem,100vw)]"
        : "w-[min(32rem,calc(100vw-2rem))] rounded-2xl bg-white shadow-float", className)}
    >
      <div className={cx("flex flex-col", side === "right" ? "h-full" : "max-h-[inherit]")}>
        <header className="flex items-center justify-between gap-4 border-b border-ink/10 px-6 py-4">
          <h2 id={id} className="text-xl">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 grid size-11 place-items-center rounded-full transition-colors hover:bg-ink/8"><CloseIcon /></button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-5">{children}</div>
        {footer && <footer className="border-t border-ink/10 px-6 py-5">{footer}</footer>}
      </div>
    </dialog>
  );
}

/** "Are you sure?" for anything that cannot be undone. Name the action on the button. */
export function Confirm({ open, onClose, title, body, action, onConfirm, busy }: {
  open: boolean; onClose: () => void; title: string; body: string; action: string; onConfirm: () => void; busy?: boolean;
}) {
  return (
    <Dialog open={open} onClose={onClose} title={title} footer={
      <div className="flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose}>Keep it</Button>
        <Button variant="danger" onClick={onConfirm} busy={busy}>{action}</Button>
      </div>
    }><p>{body}</p></Dialog>
  );
}
