"use client";

import React from "react";
import { AnimatePresence, m } from "motion/react";
import { GROW_SPRING, POP_SPRING } from "@/lib/springs";

const EASE_OUT = [0.22, 1, 0.36, 1] as const;

/** A plain button that squashes when pressed and springs back. Wide ones need a smaller squash. */
export function PressButton({
  press = 0.88,
  ...props
}: React.ComponentProps<"button"> & { press?: number }) {
  return <button type="button" data-press={press} {...props} />;
}

/** Springs in when it is added to the page */
export function PopIn({
  from = 0.4,
  ...props
}: React.ComponentProps<typeof m.span> & { from?: number }) {
  return (
    <m.span
      initial={{ scale: from, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ ...POP_SPRING, opacity: { duration: 0.12 } }}
      {...props}
    />
  );
}

export function AnimatedAccordion({
  open,
  children,
}: {
  open: boolean;
  children: React.ReactNode;
}) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <m.div
          initial={{ height: 0, opacity: 0 }}
          animate={{
            height: "auto",
            opacity: 1,
            transition: { height: GROW_SPRING, opacity: { duration: 0.15 } },
          }}
          exit={{
            height: 0,
            opacity: 0,
            transition: { duration: 0.2, ease: EASE_OUT },
          }}
          className="overflow-hidden"
        >
          {children}
        </m.div>
      )}
    </AnimatePresence>
  );
}
