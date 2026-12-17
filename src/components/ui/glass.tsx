"use client";

import { useEffect, useId, useRef, useState } from "react";
import { cx } from "./cx";

/** Only Chromium can bend what is behind an element. Others keep the plain blur from .glass. */
function canRefract() {
  const brands = (navigator as Navigator & { userAgentData?: { brands: { brand: string }[] } }).userAgentData?.brands;
  return !!brands?.some((b) => b.brand === "Chromium") && !matchMedia("(prefers-reduced-transparency: reduce)").matches;
}

/**
 * Draws how far each pixel behind the glass should shift. Flat in the middle,
 * curving near the rim like the edge of a thick pane. Red is x, green is y.
 */
function lensMap(w: number, h: number, radius: number, bezel: number) {
  const scale = 0.5; // half size is plenty: the shift is smooth
  const cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale));
  const canvas = document.createElement("canvas");
  canvas.width = cw; canvas.height = ch;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(cw, ch);
  const r = Math.min(radius, w / 2, h / 2);
  for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
    const px = (i + 0.5) / scale - w / 2, py = (j + 0.5) / scale - h / 2;
    const qx = Math.abs(px) - (w / 2 - r), qy = Math.abs(py) - (h / 2 - r);
    const ox = Math.max(qx, 0), oy = Math.max(qy, 0), len = Math.hypot(ox, oy);
    const depth = r - len - Math.min(Math.max(qx, qy), 0);
    let nx = 0, ny = 0;
    if (len > 0) { nx = (ox / len) * Math.sign(px); ny = (oy / len) * Math.sign(py); }
    else if (qx > qy) nx = Math.sign(px); else ny = Math.sign(py);
    const t = Math.max(0, 1 - depth / bezel);
    const bend = depth < 0 ? 0 : t * t * t;
    const k = (j * cw + i) * 4;
    img.data[k] = 128 - nx * bend * 127;
    img.data[k + 1] = 128 - ny * bend * 127;
    img.data[k + 2] = 128; img.data[k + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL();
}

export function Glass({ className, children, radius = 20, bezel = 26, strength = 70, blur = 5, style, ...rest }:
  React.ComponentProps<"div"> & { radius?: number; bezel?: number; strength?: number; blur?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const id = `lens${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [map, setMap] = useState<{ w: number; h: number; url: string } | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !canRefract()) return;
    let timer: ReturnType<typeof setTimeout>;
    const ro = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const w = el.offsetWidth, h = el.offsetHeight;
        if (w && h) setMap((m) => (m?.w === w && m.h === h ? m : { w, h, url: lensMap(w, h, radius, bezel) }));
      }, 80);
    });
    ro.observe(el);
    return () => { clearTimeout(timer); ro.disconnect(); };
  }, [radius, bezel]);

  return (
    <div ref={ref} className={cx("glass", className)} {...rest}
      style={{ borderRadius: radius, ...style, ...(map && { backdropFilter: `url(#${id}) blur(${blur}px) saturate(1.5)` }) }}>
      {map && (
        <svg width="0" height="0" className="absolute" aria-hidden="true">
          <filter id={id} x="0" y="0" width={map.w} height={map.h} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feImage href={map.url} x="0" y="0" width={map.w} height={map.h} preserveAspectRatio="none" result="map" />
            <feDisplacementMap in="SourceGraphic" in2="map" scale={strength} xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </svg>
      )}
      {children}
    </div>
  );
}
