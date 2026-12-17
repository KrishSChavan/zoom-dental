"use client";

import { useState } from "react";
import { changeFulfillment, recordWire, takeBackWire } from "@/app/admin/(app)/orders/actions";
import { Button } from "@/components/ui/button";
import { Confirm, Dialog } from "@/components/ui/dialog";
import { Field, TextArea } from "@/components/ui/field";
import { money, parseMoney } from "@/lib/format";
import type { Order } from "@/lib/orders";
import { useRun } from "./save";
import { statusLabel } from "./parts";

type Step = Order["fulfillmentStatus"];
const DO: Record<Step, string> = {
  unfulfilled: "", ready_for_pickup: "Mark ready for pickup", picked_up: "Mark picked up", shipped: "Mark shipped", delivered: "Mark delivered",
};

export function FulfillmentActions({ orderId, current, steps, quiet }: { orderId: number; current: Step; steps: readonly Step[]; quiet: boolean }) {
  const { run, busy } = useRun();
  const at = steps.indexOf(current);
  const next = steps[at + 1];
  const previous = steps[at - 1];
  const go = (to: Step) => run(() => changeFulfillment(orderId, to), `Order is now: ${statusLabel(to)}`, { undo: () => changeFulfillment(orderId, current) });
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
      {next && <Button variant={quiet ? "secondary" : "primary"} busy={busy} onClick={() => go(next)}>{DO[next]}</Button>}
      {previous && <button type="button" disabled={busy} onClick={() => go(previous)} className="min-h-11 text-muted underline underline-offset-4 hover:text-ink">Change back to {statusLabel(previous).toLowerCase()}</button>}
    </div>
  );
}

export function WireReceived({ orderId, dueCents }: { orderId: number; dueCents: number }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Mark wire received</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Mark wire received">
        {open && <WireForm orderId={orderId} dueCents={dueCents} onDone={() => setOpen(false)} />}
      </Dialog>
    </>
  );
}

export function TakeBackWire({ orderId, paymentId, cents }: { orderId: number; paymentId: number; cents: number }) {
  const { run, busy } = useRun();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="min-h-11 text-muted underline underline-offset-4 hover:text-ink">Recorded by mistake?</button>
      <Confirm open={open} onClose={() => setOpen(false)} busy={busy} title="Take back this wire?" action={`Take back ${money(cents)}`}
        body="The amount becomes due again. The line stays in the payment history, marked as a mistake."
        onConfirm={() => run(() => takeBackWire(orderId, paymentId), "Wire taken back", { after: () => setOpen(false) })} />
    </>
  );
}

function WireForm({ orderId, dueCents, onDone }: { orderId: number; dueCents: number; onDone: () => void }) {
  const { run, busy, error } = useRun();
  const [amount, setAmount] = useState((dueCents / 100).toFixed(2));
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const cents = parseMoney(amount);
  const problem = !cents ? "Enter an amount, like 4900 or 4900.50." : cents > dueCents ? `Only ${money(dueCents)} is still due.` : null;
  return (
    <form className="grid gap-5" onSubmit={(e) => {
      e.preventDefault();
      if (!cents || problem) return;
      run(() => recordWire({ orderId, amountCents: cents, reference, note }), cents === dueCents ? "Wire recorded. This order is paid in full." : `Wire recorded. ${money(dueCents - cents)} is still due.`, { after: onDone });
    }}>
      <p className="text-muted">Check your bank account first. This only records the payment here.</p>
      <Field label="Amount received, in dollars" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} error={problem}
        hint={cents && cents < dueCents ? `${money(dueCents - cents)} will still be due.` : `The full ${money(dueCents)} that is due.`} />
      <Field label="Bank reference (optional)" hint="The number next to the wire on your bank statement." maxLength={100} value={reference} onChange={(e) => setReference(e.target.value)} />
      <TextArea label="Note (optional)" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
      {error && <p role="alert" className="text-bad">{error}</p>}
      <Button type="submit" busy={busy} disabled={!!problem}>{cents && !problem ? `Record ${money(cents)}` : "Record wire"}</Button>
    </form>
  );
}
