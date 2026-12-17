"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { addCartItem, removeCart, setCartItem } from "@/app/admin/(app)/carts/actions";
import { Button } from "@/components/ui/button";
import { Confirm } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { MinusIcon, PlusIcon } from "@/components/ui/icons";
import type { CartLine } from "@/lib/cart";
import { money } from "@/lib/format";
import { useRun } from "./save";
import { Empty } from "./parts";

const step = "grid size-11 shrink-0 place-items-center rounded-lg transition-colors hover:bg-paper disabled:opacity-30 disabled:hover:bg-transparent";

export function CartEditor({ cartId, lines }: { cartId: number; lines: CartLine[] }) {
  if (!lines.length) return <Empty>This cart is empty. Add an item below.</Empty>;
  // Keyed on quantity so the box picks up the saved number after every change.
  return <ul>{lines.map((l) => <Line key={`${l.variantId}-${l.quantity}`} cartId={cartId} line={l} />)}</ul>;
}

function Line({ cartId, line }: { cartId: number; line: CartLine }) {
  const { run, busy } = useRun();
  const [text, setText] = useState(String(line.quantity));
  const what = line.option ? `${line.name}, ${line.option}` : line.name;
  const undo = () => setCartItem(cartId, line.variantId, line.quantity);
  const save = (n: number) => run(() => setCartItem(cartId, line.variantId, n), n ? `Quantity changed to ${n}` : `${line.name} removed`, { undo });
  const commit = () => {
    const n = Number(text);
    if (n === line.quantity) return;
    // 0 is a slip more often than a request to remove, and Remove is right there.
    if (n >= 1) save(n);
    setText(String(line.quantity)); // the saved number arrives from the server, or this stays if it was refused
  };
  return (
    <li className="grid gap-x-6 gap-y-3 grid-cols-[1fr_auto] items-center border-b border-line p-5 last:border-b-0 sm:grid-cols-[1fr_auto_6rem]">
      <div className="col-span-2 min-w-0 sm:col-span-1">
        <p className="font-medium">{line.name}</p>
        <p className="text-muted">{line.option && `${line.option}, `}{money(line.unitCents)} each, {line.stock} in stock</p>
        {line.problem && <p className="mt-1 text-sm text-bad">{line.stock > 0 && line.quantity > line.stock ? `Only ${line.stock} in stock. Lower the quantity.` : "The customer cannot buy this right now. Remove it or fix the product."}</p>}
      </div>
      <div className="flex items-center gap-3">
        <form className="flex items-center rounded-lg border border-ink/20" onSubmit={(e) => { e.preventDefault(); commit(); }}>
          <button type="button" className={step} aria-label={`One fewer ${what}`} disabled={busy || line.quantity <= 1} onClick={() => save(line.quantity - 1)}><MinusIcon /></button>
          <input inputMode="numeric" aria-label={`Quantity of ${what}`} className="min-h-11 w-12 text-center tabular-nums" value={text} disabled={busy}
            onChange={(e) => setText(e.target.value.replace(/\D/g, "").slice(0, 3))} onBlur={commit} />
          <button type="button" className={step} aria-label={`One more ${what}`} disabled={busy || line.quantity >= line.stock} onClick={() => save(line.quantity + 1)}><PlusIcon /></button>
        </form>
        <button type="button" className="min-h-11 px-1 text-muted underline underline-offset-4 hover:text-ink" disabled={busy} aria-label={`Remove ${what}`} onClick={() => save(0)}>Remove</button>
      </div>
      <p className="tabular-nums sm:text-right">{money(line.lineCents)}</p>
    </li>
  );
}

export type CartChoice = { variantId: number; name: string; option: string; sku: string; priceCents: number; stock: number };

export function AddToCart({ cartId, choices }: { cartId: number; choices: CartChoice[] }) {
  const { run, busy } = useRun();
  const [text, setText] = useState("");
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const found = words.length ? choices.filter((c) => words.every((w) => `${c.name} ${c.option} ${c.sku}`.toLowerCase().includes(w))) : [];
  return (
    <div>
      <Field label="Find a product" type="search" hint="Type a name, shade or SKU." className="max-w-md" value={text} onChange={(e) => setText(e.target.value)} />
      <p role="status" className="sr-only">{words.length > 0 && `${found.length} found`}</p>
      {words.length > 0 && found.length === 0 && <p className="mt-5 text-muted">Nothing matches. Only products that can be bought online are listed.</p>}
      {found.length > 0 && (
        <ul className="mt-5 border-t border-line">
          {found.slice(0, 8).map((c) => (
            <li key={c.variantId} className="flex items-center justify-between gap-4 border-b border-line py-3">
              <div className="min-w-0">
                <p className="font-medium">{c.name}</p>
                <p className="text-muted">{c.option && `${c.option}, `}{money(c.priceCents)}, {c.stock ? `${c.stock} in stock` : "out of stock"}</p>
              </div>
              <Button variant="secondary" busy={busy} disabled={!c.stock} aria-label={`Add ${c.name} ${c.option}`} onClick={() => run(() => addCartItem(cartId, c.variantId), `${c.name} added`)}>Add</Button>
            </li>
          ))}
        </ul>
      )}
      {found.length > 8 && <p className="mt-3 text-sm text-muted">Showing 8 of {found.length}. Type more to narrow it down.</p>}
    </div>
  );
}

export function DeleteCart({ cartId }: { cartId: number }) {
  const { run, busy, error } = useRun();
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Button variant="danger" onClick={() => setAsking(true)}>Delete cart</Button>
      <Confirm open={asking} onClose={() => setAsking(false)} busy={busy} title={`Delete cart ${cartId}?`} action="Delete cart"
        body={error ?? "The customer loses everything in it. You cannot get it back."}
        onConfirm={() => run(() => removeCart(cartId), `Cart ${cartId} deleted`, { after: () => router.push("/admin/carts") })} />
    </>
  );
}
