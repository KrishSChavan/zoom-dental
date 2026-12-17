"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { cx } from "./cx";

const roll = {
  from: (up: boolean) => ({ y: up ? "100%" : "-100%" }),
  to: { y: 0 },
  gone: (up: boolean) => ({ y: up ? "-100%" : "100%" }),
};

/** The number rolls up when it grows and down when it shrinks. */
export function RollingNumber({ value, text = String(value), className }: { value: number; text?: string; className?: string }) {
  // `turn` keys each number, so going 1, 2, 1 quickly never brings back one that is still leaving.
  const [seen, setSeen] = useState({ value, up: true, turn: 0 });
  if (seen.value !== value) setSeen({ value, up: value > seen.value, turn: seen.turn + 1 });
  return (
    // Old and new share one grid cell, so both stay inside the clipped box while they pass.
    <span className={cx("grid overflow-hidden tabular-nums", className)}>
      <AnimatePresence initial={false} custom={seen.up}>
        <motion.span key={seen.turn} className="col-start-1 row-start-1 grid place-items-center" custom={seen.up} variants={roll} initial="from" animate="to" exit="gone"
          transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}>{text}</motion.span>
      </AnimatePresence>
    </span>
  );
}
