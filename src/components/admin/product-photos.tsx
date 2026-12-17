"use client";

import { useRef, useState } from "react";
import { uploadPhoto } from "@/app/admin/(app)/products/actions";
import type { ProductDraft } from "@/app/admin/(app)/products/schema";
import { Art, ART_KINDS, ProductPicture } from "@/components/art";
import { Button } from "@/components/ui/button";
import { cx } from "@/components/ui/cx";
import { Confirm } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { ArrowLeft, ArrowRight, CloseIcon } from "@/components/ui/icons";
import { focusSoon } from "./product-options";

const MAX = 8;
type Images = ProductDraft["images"];

export function ProductPhotos({ name, images, art, onImages, onArt }: {
  name: string; images: Images; art: ProductDraft["art"]; onImages: (change: (images: Images) => Images) => void; onArt: (art: ProductDraft["art"]) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const [uploading, setUploading] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const [removing, setRemoving] = useState<string | null>(null);

  async function add(files: File[]) {
    const found = files.length > MAX - images.length ? [`A product can have ${MAX} photos. Only the first ones were added.`] : [];
    setUploading(true);
    for (const file of files.slice(0, MAX - images.length)) {
      if (file.size > 5 * 1024 * 1024) { found.push(`${file.name} is over 5 MB. Choose a smaller one.`); continue; }
      const form = new FormData();
      form.set("photo", file);
      const r = await uploadPhoto(form).catch(() => ({ ok: false as const, error: "It did not upload. Try again." }));
      if (r.ok) onImages((now) => [...now, { url: r.data, alt: "" }]);
      else found.push(`${file.name}: ${r.error}`);
    }
    setProblems(found);
    setUploading(false);
  }
  const move = (from: number, to: number) => onImages((now) => {
    const next = [...now];
    next.splice(to, 0, ...next.splice(from, 1));
    return next;
  });
  const iconButton = "grid size-11 place-items-center rounded-lg transition-colors hover:bg-ink/8 disabled:opacity-30";

  return (
    <>
      {images.length > 0 && (
        <ul ref={list} className="mb-6 grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {images.map((image, i) => (
            <li key={image.url}>
              <div className="aspect-[4/3] rounded-lg bg-tint/60 p-4"><ProductPicture product={{ name: "", art, images: [image] }} className="size-full" /></div>
              <div className="my-1 flex items-center" data-photo>
                <span className="mr-auto text-sm text-muted">{i === 0 ? "Main photo" : `Photo ${i + 1}`}</span>
                <button type="button" className={iconButton} disabled={i === 0} onClick={() => move(i, i - 1)} aria-label={`Move photo ${i + 1} earlier`}><ArrowLeft /></button>
                <button type="button" className={iconButton} disabled={i === images.length - 1} onClick={() => move(i, i + 1)} aria-label={`Move photo ${i + 1} later`}><ArrowRight /></button>
                <button type="button" className={cx(iconButton, "-mr-2")} onClick={() => setRemoving(image.url)} aria-label={`Remove photo ${i + 1}`}><CloseIcon /></button>
              </div>
              <Field label="Description for screen readers" placeholder={name ? `${name}, front view` : "What the photo shows"} maxLength={200} value={image.alt}
                onChange={(e) => onImages((now) => now.map((x) => (x.url === image.url ? { ...x, alt: e.target.value } : x)))} />
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <Button ref={addButton} variant="secondary" busy={uploading} disabled={images.length >= MAX} onClick={() => picker.current?.click()}>{uploading ? "Adding photos" : "Add photos"}</Button>
        <p className="text-sm text-muted">JPEG, PNG or WebP, up to 5 MB each and {MAX} in total.</p>
      </div>
      <input ref={picker} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden aria-label="Photos to add"
        onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ""; if (files.length) add(files); }} />
      <div role="alert">{problems.map((p) => <p key={p} className="mt-3 text-bad">{p}</p>)}</div>

      {images.length === 0 && (
        <fieldset className="mt-7 border-t border-line pt-5">
          <legend className="float-left font-medium">Drawing to show until there is a photo</legend>
          <div className="clear-both grid grid-cols-4 gap-2 pt-3 sm:grid-cols-8">
            {ART_KINDS.map((kind) => (
              <label key={kind} className={cx("cursor-pointer rounded-lg border p-1.5 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-blue", art === kind ? "border-blue bg-tint" : "border-line hover:border-muted")}>
                <input type="radio" name="art" className="sr-only" checked={art === kind} onChange={() => onArt(kind)} aria-label={kind.replace("-", " ")} />
                <Art kind={kind} className="w-full" />
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <Confirm open={removing !== null} onClose={() => setRemoving(null)} title="Remove this photo?" body="It comes off the site when you save the product." action="Remove photo"
        onConfirm={() => {
          const at = images.findIndex((x) => x.url === removing);
          onImages((now) => now.filter((x) => x.url !== removing));
          setRemoving(null);
          // The next photo's remove button, or Add photos when none are left.
          focusSoon(() => {
            const left = list.current?.querySelectorAll("[data-photo]") ?? [];
            return left.length ? left[Math.min(at, left.length - 1)].querySelector("button:last-of-type") : addButton.current;
          });
        }} />
    </>
  );
}
