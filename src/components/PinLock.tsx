"use client";

import React from "react";
import { m, type Variants } from "motion/react";
import { POP_SPRING } from "@/lib/springs";
import { PinBoxes, SHAKE_MS, usePinEntry } from "./PinEntry";

// Each state lists every value: Motion sends any that are missing back to "hidden"
const panel: Variants = {
  hidden: { opacity: 0, scale: 0.7, y: 60 },
  typing: { opacity: 1, scale: 1, x: 0, y: 0, transition: { ...POP_SPRING, opacity: { duration: 0.12 } } },
  checking: { opacity: 1, scale: 1, x: 0, y: 0 },
  wrong: {
    opacity: 1,
    scale: 1,
    x: [0, -16, 14, -10, 7, -3, 0],
    y: 0,
    transition: { duration: SHAKE_MS / 1000 },
  },
  open: {
    opacity: 0,
    scale: 1.25,
    x: 0,
    y: 0,
    transition: { delay: 0.42, duration: 0.3, ease: [0.5, 0, 0.9, 0.4] },
  },
};

export function PinLock() {
  // The address never changed, so reloading opens the page that was asked for
  const entry = usePinEntry({ onOpen: () => window.location.reload() });

  return (
    <m.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-title"
      variants={panel}
      initial="hidden"
      animate={entry.phase}
      className="w-full max-w-sm rounded-lg bg-popover p-6 text-popover-foreground ring-1 ring-foreground"
    >
      <h1 id="pin-title" className="display mb-6 text-2xl">
        ใส่ PIN เพื่อเข้าเว็บ
      </h1>

      <PinBoxes {...entry} />
    </m.div>
  );
}
