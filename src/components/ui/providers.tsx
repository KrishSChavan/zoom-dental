"use client";

import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { createContext, use, useCallback, useEffect, useRef, useState } from "react";

type Toast = { id: number; text: string; bad?: boolean; undo?: () => void };
type Show = (text: string, opts?: { bad?: boolean; undo?: () => void }) => void;
const ToastContext = createContext<Show>(() => {});

/** toast("Saved") / toast(error, { bad: true }) / toast("Hidden", { undo }) */
export const useToast = () => use(ToastContext);

export function Providers({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = useCallback<Show>((text, opts) => {
    clearTimeout(timer.current);
    setToast({ id: Date.now(), text, ...opts });
    timer.current = setTimeout(() => setToast(null), opts?.undo || opts?.bad ? 8000 : 3000);
  }, []);
  // Stays while pointed at or focused, so Undo can be reached.
  const hold = () => clearTimeout(timer.current);
  const release = () => { clearTimeout(timer.current); timer.current = setTimeout(() => setToast(null), 4000); };
  // Alt+Z reaches Undo from anywhere on the page.
  const undoButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!toast?.undo) return;
    const onKey = (e: KeyboardEvent) => { if (e.altKey && e.code === "KeyZ") { e.preventDefault(); undoButton.current?.focus(); } };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [toast]);

  // Re-opening the popover puts each new toast above any dialog that is open.
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!toast || !layer.current?.showPopover) return;
    if (layer.current.matches(":popover-open")) layer.current.hidePopover();
    layer.current.showPopover();
  }, [toast]);

  return (
    <MotionConfig reducedMotion="user" transition={{ type: "spring", stiffness: 420, damping: 38 }}>
      <ToastContext value={show}>
        {children}
        <div ref={layer} popover="manual" role="status" aria-live="polite" className="pointer-events-none fixed inset-x-4 top-auto bottom-24 z-50 m-0 flex w-auto justify-center overflow-visible bg-transparent">
          <AnimatePresence mode="popLayout">
            {toast && (
              <motion.div
                key={toast.id} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }}
                onPointerEnter={hold} onPointerLeave={release} onFocus={hold} onBlur={release}
                className={`pointer-events-auto flex items-center gap-4 rounded-lg px-4 py-3 text-white shadow-float ${toast.bad ? "bg-bad" : "bg-ink"}`}
              >
                <span>{toast.text}</span>
                {toast.undo && (
                  <button ref={undoButton} aria-keyshortcuts="Alt+Z" title="Alt+Z" className="font-semibold underline underline-offset-4" onClick={() => { toast.undo?.(); setToast(null); }}>Undo</button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </ToastContext>
    </MotionConfig>
  );
}
