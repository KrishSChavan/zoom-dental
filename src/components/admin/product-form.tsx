"use client";

import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { save } from "@/app/admin/(app)/products/actions";
import { type ProductDraft, productSchema } from "@/app/admin/(app)/products/schema";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Select, Switch, TextArea } from "@/components/ui/field";
import { CloseIcon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/providers";
import { plural } from "@/lib/format";
import { Panel } from "./parts";
import { type OptionsView, ProductOptions } from "./product-options";
import { ProductPhotos } from "./product-photos";

type Choices = { categories: { id: number; name: string; type: ProductDraft["type"] }[]; brands: string[] };

function findErrors(draft: ProductDraft) {
  const errors: Record<string, string> = {};
  for (const issue of productSchema.safeParse(draft).error?.issues ?? []) errors[issue.path.join(".")] ??= issue.message;
  return errors;
}

/** `counts` is live stock by option ID. It refreshes on its own, apart from what is being typed. */
export function ProductForm({ initial, counts, choices }: { initial: ProductDraft; counts: Record<number, number>; choices: Choices }) {
  const router = useRouter();
  const toast = useToast();
  const form = useRef<HTMLDivElement>(null);
  const [saved, setSaved] = useState(initial);
  const [d, setDraft] = useState(initial);
  const [view, setView] = useState<OptionsView>("price");
  const [tried, setTried] = useState(false);
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);

  const dirty = JSON.stringify(d) !== JSON.stringify(saved);
  const errors = tried ? findErrors(d) : {};
  const problems = Object.values(errors);
  const update = (change: (draft: ProductDraft) => ProductDraft) => { setFailure(""); setDraft(change); };
  const set = (change: Partial<ProductDraft>) => update((x) => ({ ...x, ...change }));
  const guard = useLeaveGuard(dirty);

  async function submit() {
    const draft = { ...d, variants: d.variants.map((v) => ({ ...v, stockWas: v.id ? counts[v.id] ?? null : null })) };
    const found = findErrors(draft);
    setTried(true);
    if (Object.keys(found).length) {
      const field = Object.keys(found).find((k) => /^variants\.\d+\./.test(k))?.split(".")[2];
      if (field) setView(["weight", "length", "width", "height"].includes(field) ? "size" : "price");
      requestAnimationFrame(() => {
        const first = form.current?.querySelector<HTMLElement>('[aria-invalid="true"]') ?? form.current?.querySelector<HTMLElement>('[role="alert"]:not(:empty)');
        first?.scrollIntoView({ block: "center" });
        first?.focus({ preventScroll: true });
      });
      return;
    }
    setBusy(true);
    const r = await save(draft).catch(() => ({ ok: false as const, error: "That did not save. Check your connection and try again." }));
    setBusy(false);
    if (!r.ok) {
      setFailure(r.error);
      router.refresh(); // picks up counts that changed elsewhere
      return;
    }
    toast("Product saved");
    setTried(false);
    setSaved(r.data);
    setDraft(r.data);
    if (!d.id) router.replace(`/admin/products/${r.data.id}`);
  }

  function discard() {
    const before = d;
    setDraft(saved);
    setTried(false);
    setFailure("");
    toast("Changes discarded", { undo: () => setDraft(before) });
  }

  return (
    <div ref={form} className="[&_:is(input,select,textarea,button)]:scroll-my-32">
      <div inert={busy} className="grid gap-6">
        <Panel title="Basics">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Name" className="sm:col-span-2" maxLength={120} value={d.name} error={errors.name} onChange={(e) => set({ name: e.target.value })} />
            <Select label="Type" value={d.type} hint={d.type === "equipment" ? "Machines customers can see in a demo." : "Materials and parts sold in the shop."}
              onChange={(e) => {
                const type = e.target.value === "equipment" ? "equipment" as const : "consumable" as const;
                // Machines are only tracked as low once there are none, unless the owner says otherwise.
                set({ type, categoryId: null, ...(!d.id && { variants: d.variants.map((v) => ({ ...v, lowStockAt: type === "equipment" ? "0" : "5" })) }) });
              }}>
              <option value="consumable">Supplies</option><option value="equipment">Equipment</option>
            </Select>
            <Select label="Category" value={d.categoryId ?? ""} error={errors.categoryId} onChange={(e) => set({ categoryId: Number(e.target.value) || null })}>
              <option value="">Choose a category</option>
              {choices.categories.filter((c) => c.type === d.type).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
            <Field label="Brand" hint="Pick one, or type a new name." list="brands" maxLength={60} autoComplete="off" value={d.brand} error={errors.brand} onChange={(e) => set({ brand: e.target.value })} />
            <datalist id="brands">{choices.brands.map((b) => <option key={b} value={b} />)}</datalist>
            <Field label="Short line under the name" placeholder="98 mm, pre-shaded" maxLength={120} value={d.tagline} error={errors.tagline} onChange={(e) => set({ tagline: e.target.value })} />
            <TextArea label="Description" className="sm:col-span-2" maxLength={4000} value={d.description} error={errors.description} onChange={(e) => set({ description: e.target.value })} />
          </div>
        </Panel>

        <Panel title="Photos" hint="The first photo is the one shown in lists.">
          <ProductPhotos name={d.name} images={d.images} art={d.art} onArt={(art) => set({ art })} onImages={(change) => update((x) => ({ ...x, images: change(x.images) }))} />
        </Panel>

        <Panel title="Options and prices" flush>
          <ProductOptions draft={d} counts={counts} errors={errors} update={update} view={view} onView={setView} />
        </Panel>

        <Panel title="Details">
          <TextArea label="Highlights" hint="One per line. These show as a list on the product page." value={d.highlights} error={errors.highlights} onChange={(e) => set({ highlights: e.target.value })} />
          <h3 className="mt-7 font-medium">Specs</h3>
          <p className="text-sm text-muted">Facts people compare, such as Diameter and 98 mm.</p>
          <ul className="mt-3 grid gap-3 sm:gap-2">
            {d.specs.map((s, i) => {
              const edit = (change: Partial<typeof s>) => set({ specs: d.specs.map((x, n) => (n === i ? { ...x, ...change } : x)) });
              return (
                <li key={i} className="grid grid-cols-[minmax(0,1fr)_2.75rem] gap-2 sm:grid-cols-[14rem_minmax(0,1fr)_2.75rem]">
                  <Field label={`Spec ${i + 1} name`} hideLabel placeholder="Name" maxLength={60} value={s.label} onChange={(e) => edit({ label: e.target.value })} />
                  <Field label={`Spec ${i + 1} value`} hideLabel placeholder="Value" maxLength={200} className="max-sm:col-start-1 max-sm:row-start-2" value={s.value} onChange={(e) => edit({ value: e.target.value })} />
                  <button type="button" onClick={() => set({ specs: d.specs.filter((_, n) => n !== i) })} aria-label={`Remove spec ${s.label || i + 1}`} className="grid size-11 place-items-center rounded-lg text-muted hover:text-bad"><CloseIcon /></button>
                </li>
              );
            })}
          </ul>
          {errors.specs && <p role="alert" className="mt-2 text-bad">{errors.specs}</p>}
          <Button variant="secondary" className="mt-3" onClick={() => set({ specs: [...d.specs, { label: "", value: "" }] })} disabled={d.specs.length >= 40}>Add a spec</Button>
        </Panel>

        <Panel title="Selling">
          <div className="grid max-w-2xl gap-6">
            <Switch label="Visible on the site" hint="Off hides the product from customers. Nothing is deleted." checked={d.visible} onChange={(visible) => set({ visible })} />
            {d.type === "equipment" && (
              <>
                <Switch label="Can be bought online" hint="Adds an add to cart button next to Book a demo." checked={d.buyOnline} onChange={(buyOnline) => set({ buyOnline })} />
                <Switch label="Show price" hint={d.buyOnline ? "Always on while the machine can be bought online." : "Off shows \"Price on request\" instead."}
                  checked={d.showPrice || d.buyOnline} disabled={d.buyOnline} onChange={(showPrice) => set({ showPrice })} />
              </>
            )}
          </div>
        </Panel>
      </div>

      <div className="pointer-events-none sticky bottom-4 z-20 pt-6">
        <AnimatePresence>
          {dirty && (
            <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}
              className="pointer-events-auto flex flex-wrap items-center justify-end gap-3 rounded-xl border border-line bg-white p-3 pl-5 shadow-float">
              <p role="alert" className={`mr-auto max-sm:w-full ${failure || problems.length ? "text-bad" : "text-muted"}`}>
                {failure || (problems.length > 1 ? `${plural(problems.length, "field")} to fix before saving` : problems[0]) || "You have unsaved changes"}
              </p>
              <Button variant="secondary" onClick={discard} disabled={busy}>Discard</Button>
              <Button onClick={submit} busy={busy}>{busy ? "Saving" : "Save product"}</Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <Dialog open={guard.asking} onClose={guard.stay} title="Leave without saving?" footer={
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="danger" onClick={guard.leave}>Leave without saving</Button>
          <Button onClick={guard.stay}>Keep editing</Button>
        </div>
      }><p>Your changes to {d.name || "this product"} are not saved yet.</p></Dialog>
    </div>
  );
}

// The part of the browser's Navigation API used below. TypeScript does not ship it yet.
type NavigateEvent = Event & { navigationType: string; destination: { key: string } };
type NavigationApi = EventTarget & { traverseTo: (key: string) => void };

/** Asks before links, the back button or closing the tab throw away unsaved work. */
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
