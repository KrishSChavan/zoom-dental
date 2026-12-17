"use client";

import { useRouter } from "next/navigation";
import { createContext, use, useCallback, useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

/**
 * Asks before links, the back button or closing the tab throw away unsaved work.
 * One guard per page, however many forms it has: each form reports with useUnsaved().
 */
const Report = createContext<(id: string, dirty: boolean) => void>(() => {});

export function useUnsaved(dirty: boolean) {
  const report = use(Report);
  const id = useId();
  useEffect(() => {
    report(id, dirty);
    return () => report(id, false);
  }, [report, id, dirty]);
}

export function LeaveGuard({ children }: { children: React.ReactNode }) {
  const [dirty, setDirty] = useState<ReadonlySet<string>>(new Set());
  const report = useCallback((id: string, on: boolean) => setDirty((s) => {
    if (s.has(id) === on) return s;
    const next = new Set(s);
    if (on) next.add(id); else next.delete(id);
    return next;
  }), []);
  const guard = useLeaveGuard(dirty.size > 0);
  return (
    <Report value={report}>
      {children}
      <Dialog open={guard.asking} onClose={guard.stay} title="Leave without saving?" footer={
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="danger" onClick={guard.leave}>Leave without saving</Button>
          <Button onClick={guard.stay}>Keep editing</Button>
        </div>
      }><p>You have changes on this page that are not saved yet.</p></Dialog>
    </Report>
  );
}

type NavigateEvent = Event & { navigationType: string; destination: { key: string } };
type NavigationApi = EventTarget & { traverseTo: (key: string) => void };

function useLeaveGuard(dirty: boolean) {
  const router = useRouter();
  const [go, setGo] = useState<(() => void) | null>(null);
  const leaving = useRef(false);

  useEffect(() => {
    if (!dirty) return;
    leaving.current = false;
    const navigation = (window as { navigation?: NavigationApi }).navigation;
    const onClose = (e: BeforeUnloadEvent) => { if (!leaving.current) e.preventDefault(); };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element).closest("a");
      if (!a?.href || a.target || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.origin !== location.origin) return;
      e.preventDefault();
      e.stopPropagation();
      setGo(() => () => router.push(a.pathname + a.search));
    };
    const onBack = (event: Event) => {
      const e = event as NavigateEvent;
      if (e.navigationType !== "traverse" || !e.cancelable || leaving.current) return;
      e.preventDefault();
      setGo(() => () => navigation!.traverseTo(e.destination.key));
    };
    window.addEventListener("beforeunload", onClose);
    document.addEventListener("click", onClick, true);
    navigation?.addEventListener("navigate", onBack);
    return () => {
      window.removeEventListener("beforeunload", onClose);
      document.removeEventListener("click", onClick, true);
      navigation?.removeEventListener("navigate", onBack);
    };
  }, [dirty, router]);

  return {
    asking: go !== null,
    stay: () => setGo(null),
    leave: () => { leaving.current = true; setGo(null); go?.(); },
  };
}
