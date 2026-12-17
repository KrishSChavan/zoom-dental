"use client";

import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { createContext, use, useCallback, useRef, useState } from "react";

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

  return (
    <MotionConfig reducedMotion="user" transition={{ type: "spring", stiffness: 420, damping: 38 }}>
      <ToastContext value={show}>
        {children}
        <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-6 z-50 flex justify-center">
          <AnimatePresence mode="popLayout">
            {toast && (
              <motion.div
                key={toast.id} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }}
                className={`pointer-events-auto flex items-center gap-4 rounded-lg px-4 py-3 text-white shadow-float ${toast.bad ? "bg-bad" : "bg-ink"}`}
              >
                <span>{toast.text}</span>
                {toast.undo && (
                  <button className="font-semibold underline underline-offset-4" onClick={() => { toast.undo?.(); setToast(null); }}>Undo</button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </ToastContext>
    </MotionConfig>
  );
}
