"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { startTransition, useOptimistic, useRef, useState } from "react";
import { changeStock, getHistory, undoStock } from "@/app/admin/(app)/inventory/actions";
import { Button } from "@/components/ui/button";
import { cx } from "@/components/ui/cx";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { useToast } from "@/components/ui/providers";
import type { InventoryRow, StockChange } from "@/lib/admin-products";
import { formatDateTime } from "@/lib/time";
import { Empty, Panel } from "./parts";
import { Choice } from "./product-choice";

const REASONS = [["count", "Counted"], ["received", "Delivery"], ["damaged", "Damaged"], ["other", "Other"]] as const;
type Reason = (typeof REASONS)[number][0];
const REASON_NAMES: Record<StockChange["reason"], string> = { ...Object.fromEntries(REASONS) as Record<Reason, string>, initial: "First count", sold: "Sold", returned: "Returned" };
/** Changes are null while loading, or a message when loading failed. */
type History = { row: InventoryRow; changes: StockChange[] | string | null };
const columns = "xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_15.5rem_13.5rem_4.5rem]";

export function InventoryTable({ rows }: { rows: InventoryRow[] }) {
  const params = useSearchParams();
  const show = params.get("show") === "low" ? "low" : "all";
  const [search, setSearch] = useState(params.get("q") ?? "");
  const [history, setHistory] = useState<History | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const remember = (q: string, s: string) => window.history.replaceState(null, "", `?${new URLSearchParams({ ...(q && { q }), ...(s === "low" && { show: s }) })}`);

  async function openHistory(row: InventoryRow) {
    setHistory({ row, changes: null });
    setHistoryOpen(true);
    const r = await getHistory(row.id).catch(() => ({ ok: false as const, error: "The history did not load. Close this and try again." }));
    setHistory((now) => (now?.row.id === row.id ? { row, changes: r.ok ? r.data : r.error } : now));
  }

  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = rows.filter((r) => {
    const haystack = `${r.name} ${r.option} ${r.sku}`.toLowerCase();
    return (show === "all" || r.low) && words.every((w) => haystack.includes(w));
  });
  const low = rows.filter((r) => r.low).length;

  return (
    <>
      <div className="mb-5 flex flex-wrap gap-3">
        <Field label="Search inventory" hideLabel type="search" placeholder="Search by item, option or SKU" className="min-w-0 grow basis-64" value={search}
          onChange={(e) => { setSearch(e.target.value); remember(e.target.value, show); }} />
        <Choice label="Show" options={[["all", "All items"], ["low", `Low or out (${low})`]]} value={show} onChange={(s) => remember(search, s)} />
      </div>
      <Panel flush>
        {shown.length > 0 && (
          <div className={cx("hidden gap-x-5 border-b border-line px-5 py-3 text-sm font-medium text-muted xl:grid", columns)} aria-hidden="true">
            <span>Item</span><span>Option</span><span>SKU</span><span>In stock</span>
          </div>
        )}
        <ul>{shown.map((r) => <Row key={r.id} row={r} onHistory={() => openHistory(r)} />)}</ul>
        {!shown.length && <Empty>{search ? "Nothing matches. Try a shorter search or choose All items." : show === "low" ? "Nothing is low. Every visible item is above its low-stock level." : "Nothing to count yet. Add a product first."}</Empty>}
      </Panel>
      <Dialog open={historyOpen} onClose={() => setHistoryOpen(false)} title="Stock history" side="right">{history && <HistoryList {...history} />}</Dialog>
    </>
  );
}

const asCount = (text: string) => (/^\d{1,6}$/.test(text.trim()) ? Number(text) : null);

function Row({ row: r, onHistory }: { row: InventoryRow; onHistory: () => void }) {
  const toast = useToast();
  const router = useRouter();
  const name = [r.name, r.option].filter(Boolean).join(", ");
  const [stock, showStock] = useOptimistic(r.stock);
  /** What was typed, and the count on screen when typing began. */
  const [typed, setTyped] = useState<{ text: string; was: number } | null>(null);
  const [reason, setReason] = useState<Reason>("count");
  const [delivery, setDelivery] = useState<string | null>(null);
  const [wrong, setWrong] = useState(false);
  const addButton = useRef<HTMLButtonElement>(null);
  const changed = typed !== null && typed.text.trim() !== String(stock);

  const change = (by: "set" | "add", amount: number, why: Reason, was?: number) => startTransition(async () => {
    showStock(by === "set" ? amount : stock + amount);
    const result = await changeStock({ variantId: r.id, by, amount, reason: why, was });
    if (!result.ok) {
      toast(result.error, { bad: true });
      return router.refresh();
    }
    const moved = result.data;
    if (moved === 0) return toast("The count was already right");
    toast(by === "add" ? `Added ${amount} to ${name}` : `${name} is now ${amount}`, {
      undo: () => startTransition(async () => {
        const undone = await undoStock(r.id, moved);
        toast(undone.ok ? "Change undone" : undone.error, { bad: !undone.ok });
      }),
    });
  });
  const reset = () => { setTyped(null); setReason("count"); setWrong(false); };
  const saveCount = () => {
    if (!changed) return reset();
    const amount = asCount(typed.text);
    setWrong(amount === null);
    if (amount === null) return toast("Enter a whole number, 0 or more.", { bad: true });
    reset();
    change("set", amount, reason, typed.was);
  };
  const closeDelivery = (refocus: boolean) => {
    setDelivery(null);
    if (refocus) requestAnimationFrame(() => addButton.current?.focus());
  };
  const saveDelivery = (refocus: boolean) => {
    const amount = asCount(delivery ?? "");
    if (!amount) return toast("Enter how many arrived.", { bad: true });
    closeDelivery(refocus);
    change("add", amount, "received");
  };

  return (
    <li className={cx("grid grid-cols-2 items-center gap-x-5 gap-y-1 border-b border-line px-5 py-3 last:border-b-0 max-xl:py-4 sm:max-xl:grid-cols-[minmax(0,1fr)_auto_auto]", columns)}>
      <Link href={`/admin/products/${r.productId}`} className="font-medium underline-offset-4 hover:underline max-xl:col-span-full">{r.name}</Link>
      <span className={cx(!r.option && "max-xl:hidden")}>{r.option}</span>
      <span className={cx("text-sm text-muted [overflow-wrap:anywhere] sm:max-xl:col-span-2", r.option && "max-xl:text-right")}>{r.sku}</span>
      {/* Moving from the count to its reason should not save yet, so this waits until focus leaves both. */}
      <div className="flex items-center gap-2 max-xl:mt-2 max-sm:col-span-2" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) saveCount(); }}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); saveCount(); } if (e.key === "Escape") reset(); }}>
        <input className="input w-24 shrink-0 tabular-nums" inputMode="numeric" aria-label={`Count of ${name}`} aria-invalid={wrong || undefined}
          value={typed?.text ?? stock} onFocus={(e) => e.target.select()} onChange={(e) => setTyped({ text: e.target.value, was: typed?.was ?? stock })} />
        {changed ? (
          <select className="input min-w-0" aria-label={`Why the count of ${name} changed`} value={reason} onChange={(e) => setReason(e.target.value as Reason)}>
            {REASONS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        ) : r.low ? <span className="text-sm whitespace-nowrap text-bad">{stock === 0 ? "Out of stock" : "Low"}</span>
          : <span className="text-sm text-muted xl:hidden">In stock</span>}
      </div>
      <div className="max-sm:mt-1 sm:max-xl:mt-2">
        {delivery === null ? <Button ref={addButton} variant="secondary" onClick={() => setDelivery("")} aria-label={`Add stock to ${name}`}>Add stock</Button> : (
          // Like the count, an amount saves when focus leaves. Escape puts the button back.
          <div className="flex gap-2" onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); saveDelivery(true); } if (e.key === "Escape") closeDelivery(true); }}
            onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) { if (delivery.trim()) saveDelivery(false); else closeDelivery(false); } }}>
            <input autoFocus className="input w-28 shrink-0 tabular-nums" inputMode="numeric" placeholder="How many" aria-label={`How many of ${name} arrived`} value={delivery} onChange={(e) => setDelivery(e.target.value)} />
            <Button onClick={() => saveDelivery(true)}>Add</Button>
          </div>
        )}
      </div>
      <button type="button" onClick={onHistory} aria-label={`History of ${name}`} className="min-h-11 text-muted underline-offset-4 hover:text-ink hover:underline max-sm:mt-1 max-xl:justify-self-end sm:max-xl:mt-2">History</button>
    </li>
  );
}

function HistoryList({ row, changes }: History) {
  if (typeof changes === "string") return <p className="text-bad">{changes}</p>;
  return (
    <>
      <p className="font-medium">{row.name}</p>
      <p className="text-ink/80">{[row.option, row.sku].filter(Boolean).join(", ")}</p>
      {changes?.length === 0 && <p className="mt-6 border-t border-ink/10 pt-5">No changes yet. The count has not moved since this item was added.</p>}
      <ul className="mt-6">
        {changes?.map((c) => (
          <li key={c.id} className="grid grid-cols-[3.5rem_1fr_auto] items-baseline gap-x-3 border-t border-ink/10 py-3.5">
            <span className="text-lg font-medium tabular-nums">{c.delta > 0 ? `+${c.delta}` : `\u2212${-c.delta}`}</span>
            <div>
              <p>{c.note || REASON_NAMES[c.reason]}</p>
              <p className="text-sm text-ink/70">{[c.who, formatDateTime(c.at)].filter(Boolean).join(", ")}</p>
            </div>
            <span className="text-sm whitespace-nowrap tabular-nums">{c.stockAfter} in stock</span>
          </li>
        ))}
      </ul>
    </>
  );
}
