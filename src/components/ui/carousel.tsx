"use client";

import { animate, motion, useMotionValue, useReducedMotion } from "motion/react";
import { Children, useCallback, useEffect, useRef, useState } from "react";
import { cx } from "./cx";
import { ArrowLeft, ArrowRight } from "./icons";

const GAP = 20;

/** Drag, use the arrows, or tab through. Bleeds off the right edge so it is clear there is more. */
export function Carousel({ label, heading, children, itemClassName }: { label: string; heading?: React.ReactNode; children: React.ReactNode; itemClassName?: string }) {
  const items = Children.toArray(children);
  const view = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLUListElement>(null);
  const dragged = useRef(false);
  const x = useMotionValue(0);
  const still = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [limit, setLimit] = useState(0); // furthest left the track can go, as a positive number
  const [measured, setMeasured] = useState(false);
  const [step, setStep] = useState(1);

  useEffect(() => {
    const measure = () => {
      const first = track.current?.firstElementChild as HTMLElement | null;
      if (!view.current || !track.current || !first) return;
      setStep(first.offsetWidth + GAP);
      const style = getComputedStyle(view.current);
      const inner = view.current.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      setLimit(Math.max(0, items.length * (first.offsetWidth + GAP) - GAP - inner));
      setMeasured(true);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(view.current!);
    return () => ro.disconnect();
  }, [items.length]);

  const last = Math.ceil(limit / step - 0.05);
  const at = Math.min(index, Math.max(0, last));
  const go = useCallback((to: number, velocity = 0) => {
    const i = Math.max(0, Math.min(last, to));
    setIndex(i);
    const target = -Math.min(i * step, limit);
    if (still) x.set(target);
    else animate(x, target, { type: "spring", stiffness: 260, damping: 32, velocity });
  }, [last, limit, step, still, x]);

  // Keep the same card in place when the window is resized.
  useEffect(() => { x.set(-Math.min(at * step, limit)); }, [step, limit]); // eslint-disable-line react-hooks/exhaustive-deps

  const arrow = "grid size-12 place-items-center rounded-full border border-ink/25 bg-white/85 transition duration-200 hover:border-ink active:scale-95 disabled:opacity-35 disabled:hover:border-ink/25";
  return (
    <section aria-roledescription="carousel" aria-label={label} onKeyDown={(e) => {
      if (e.key === "ArrowRight") { e.preventDefault(); go(at + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); go(at - 1); }
    }}>
      <div className="wrap mb-6 flex items-end justify-between gap-6">
        <div>{heading}</div>
        {items.length > 1 && (measured ? limit > 0 : true) && (
          <div className="flex shrink-0 gap-2">
            <button type="button" className={arrow} disabled={at === 0} onClick={() => go(at - 1)} aria-label="Previous"><ArrowLeft /></button>
            <button type="button" className={arrow} disabled={measured && at >= last} onClick={() => go(at + 1)} aria-label="Next"><ArrowRight /></button>
          </div>
        )}
      </div>
      <div ref={view} className="wrap">
        <motion.ul
          ref={track} drag={limit > 0 ? "x" : false} style={{ x, gap: GAP, touchAction: "pan-y" }}
          dragConstraints={{ left: -limit, right: 0 }} dragElastic={0.12} dragMomentum={false}
          onDragStart={() => { dragged.current = true; }}
          onDragEnd={(_, info) => {
            go(Math.round(-(x.get() + info.velocity.x * 0.18) / step), info.velocity.x);
            setTimeout(() => { dragged.current = false; }, 0);
          }}
          onClickCapture={(e) => { if (dragged.current) { e.preventDefault(); e.stopPropagation(); } }}
          className={cx("flex w-max", limit > 0 && "cursor-grab active:cursor-grabbing")}
        >
          {items.map((child, i) => (
            <li key={i} className={cx("shrink-0", itemClassName)} onDragStart={(e) => e.preventDefault()}
              onFocus={(e) => {
                if (!(e.target as HTMLElement).matches(":focus-visible")) return;
                if (i * step + x.get() < 0 || (i + 1) * step - GAP + x.get() > view.current!.clientWidth) go(i);
              }}>
              {child}
            </li>
          ))}
        </motion.ul>
      </div>
    </section>
  );
}
