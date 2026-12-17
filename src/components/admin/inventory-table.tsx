"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { startTransition, useOptimistic, useState } from "react";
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
const columns = "lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_15.5rem_13.5rem_4.5rem]";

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
          <div className={cx("hidden gap-x-5 border-b border-line px-5 py-3 text-sm font-medium text-muted lg:grid", columns)} aria-hidden="true">
            <span>Item</span><span>Option</span><span>SKU</span><span>In stock</span>
          </div>
        )}
        <ul>{shown.map((r) => <Row key={r.id} row={r} onHistory={() => openHistory(r)} />)}</ul>
        {!shown.length && <Empty>{search ? "Nothing matches. Try a shorter search or choose All items." : show === "low" ? "Nothing is low. Everything on sale is above its low-stock level." : "Nothing to count yet. Add a product first."}</Empty>}
      </Panel>
      <Dialog open={historyOpen} onClose={() => setHistoryOpen(false)} title="Stock history" side="right">{history && <HistoryList {...history} />}</Dialog>
    </>
  );
}

const asCount = (text: string) => (/^\d{1,6}$/.test(text.trim()) ? Number(text) : null);

function Row({ row: r, onHistory }: { row: InventoryRow; onHistory: () => void }) {
  const toast = useToast();
  const name = [r.name, r.option].filter(Boolean).join(", ");
  const [stock, showStock] = useOptimistic(r.stock);
  const [typed, setTyped] = useState<string | null>(null);
  const [reason, setReason] = useState<Reason>("count");
  const [delivery, setDelivery] = useState<string | null>(null);
  const [wrong, setWrong] = useState(false);
  const changed = typed !== null && typed.trim() !== String(stock);

  const change = (by: "set" | "add", amount: number, why: Reason) => startTransition(async () => {
    showStock(by === "set" ? amount : stock + amount);
    const result = await changeStock({ variantId: r.id, by, amount, reason: why });
    if (!result.ok) return toast(result.error, { bad: true });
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
    const amount = asCount(typed);
    setWrong(amount === null);
    if (amount === null) return toast("Enter a whole number, 0 or more.", { bad: true });
    reset();
    change("set", amount, reason);
  };
  const saveDelivery = () => {
    const amount = asCount(delivery ?? "");
    if (!amount) return toast("Enter how many arrived.", { bad: true });
    setDelivery(null);
    change("add", amount, "received");
  };

  return (
    <li className={cx("grid grid-cols-2 items-center gap-x-5 gap-y-1 border-b border-line px-5 py-3 last:border-b-0 max-lg:py-4", columns)}>
      <Link href={`/admin/products/${r.productId}`} className="font-medium underline-offset-4 hover:underline max-lg:col-span-2">{r.name}</Link>
      <span className={cx(!r.option && "max-lg:hidden")}>{r.option}</span>
      <span className={cx("text-sm text-muted [overflow-wrap:anywhere]", r.option && "max-lg:text-right")}>{r.sku}</span>
      {/* Moving from the count to its reason should not save yet, so this waits until focus leaves both. */}
      <div className="flex items-center gap-2 max-lg:col-span-2 max-lg:mt-2" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) saveCount(); }}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); saveCount(); } if (e.key === "Escape") reset(); }}>
        <input className="input w-24 shrink-0 tabular-nums" inputMode="numeric" aria-label={`Count of ${name}`} aria-invalid={wrong || undefined}
          value={typed ?? stock} onFocus={(e) => e.target.select()} onChange={(e) => setTyped(e.target.value)} />
        {changed ? (
          <select className="input" aria-label={`Why the count of ${name} changed`} value={reason} onChange={(e) => setReason(e.target.value as Reason)}>
            {REASONS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        ) : r.low ? <span className="text-sm whitespace-nowrap text-bad">{stock === 0 ? "Out of stock" : "Low"}</span>
          : <span className="text-sm text-muted lg:hidden">In stock</span>}
      </div>
      <div className="max-lg:mt-1">
        {delivery === null ? <Button variant="secondary" onClick={() => setDelivery("")} aria-label={`Add stock to ${name}`}>Add stock</Button> : (
          <div className="flex gap-2" onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); saveDelivery(); } if (e.key === "Escape") setDelivery(null); }}
            onBlur={(e) => { if (!delivery && !e.currentTarget.contains(e.relatedTarget)) setDelivery(null); }}>
            <input autoFocus className="input w-24 shrink-0 tabular-nums" inputMode="numeric" placeholder="How many" aria-label={`How many of ${name} arrived`} value={delivery} onChange={(e) => setDelivery(e.target.value)} />
            <Button onClick={saveDelivery}>Add</Button>
          </div>
        )}
      </div>
      <button type="button" onClick={onHistory} aria-label={`History of ${name}`} className="min-h-11 text-muted underline-offset-4 hover:text-ink hover:underline max-lg:mt-1 max-lg:justify-self-end">History</button>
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
