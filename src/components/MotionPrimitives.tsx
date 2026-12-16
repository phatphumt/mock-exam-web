"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, animate, motion, useMotionValue } from "motion/react";

export const EASE_OUT = [0.22, 1, 0.36, 1] as const;

export const SPRING_SNAPPY = {
  type: "spring" as const,
  stiffness: 520,
  damping: 32,
  mass: 0.7,
};

export const SPRING_EXPRESSIVE = {
  type: "spring" as const,
  stiffness: 380,
  damping: 24,
  mass: 0.85,
};

export function AnimatedNumber({
  value,
  isDecimal,
  className = "",
}: {
  value: number;
  isDecimal: boolean;
  className?: string;
}) {
  const mv = useMotionValue(0);
  const [display, setDisplay] = useState("0");

  useEffect(() => {
    const controls = animate(mv, value, {
      duration: 0.75,
      ease: EASE_OUT,
      onUpdate: (latest) => {
        const rounded = Math.round(latest * 10) / 10;
        setDisplay(isDecimal ? rounded.toFixed(1) : String(Math.round(latest)));
      },
    });
    return () => controls.stop();
  }, [value, isDecimal, mv]);

  return <span className={className}>{display}</span>;
}

export function AnimatedScoreRing({
  ratio,
  isHigh,
}: {
  ratio: number;
  isHigh: boolean;
}) {
  const clamped = Math.max(0, Math.min(1, ratio));
  const r = 20;
  const c = 2 * Math.PI * r;

  return (
    <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
      <svg
        width="48"
        height="48"
        viewBox="0 0 48 48"
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx="24"
          cy="24"
          r={r}
          fill="none"
          stroke="rgba(17, 24, 39, 0.1)"
          strokeWidth="3.5"
        />
        <motion.circle
          cx="24"
          cy="24"
          r={r}
          fill="none"
          stroke={isHigh ? "var(--ok)" : "var(--accent)"}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - clamped) }}
          transition={{ duration: 0.85, ease: EASE_OUT }}
        />
      </svg>
      <motion.svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        className="absolute"
        aria-hidden="true"
      >
        <motion.path
          d="M5 13l4 4L19 7"
          stroke={isHigh ? "var(--ok)" : "var(--accent)"}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ delay: 0.28, duration: 0.4, ease: EASE_OUT }}
        />
      </motion.svg>
    </div>
  );
}

const BURST_PARTICLES = [
  { x: -72, y: -44, rot: -35, color: "#1e3a5f", size: 7, delay: 0.02 },
  { x: -46, y: -68, rot: 25, color: "#15803d", size: 6, delay: 0.05 },
  { x: -18, y: -74, rot: -15, color: "#d97706", size: 7, delay: 0.03 },
  { x: 16, y: -76, rot: 40, color: "#0284c7", size: 6, delay: 0.06 },
  { x: 48, y: -64, rot: -30, color: "#15803d", size: 8, delay: 0.04 },
  { x: 76, y: -40, rot: 20, color: "#1e3a5f", size: 6, delay: 0.02 },
  { x: -84, y: -12, rot: -50, color: "#d97706", size: 6, delay: 0.07 },
  { x: 86, y: -8, rot: 45, color: "#0284c7", size: 7, delay: 0.05 },
  { x: -58, y: 24, rot: 30, color: "#15803d", size: 5, delay: 0.08 },
  { x: 60, y: 26, rot: -25, color: "#d97706", size: 6, delay: 0.06 },
  { x: -30, y: -46, rot: 15, color: "#0284c7", size: 5, delay: 0.09 },
  { x: 32, y: -48, rot: -20, color: "#1e3a5f", size: 5, delay: 0.08 },
];

export function CelebrationBurst({ active }: { active: boolean }) {
  if (!active) return null;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute left-10 top-10 z-10 h-0 w-0 overflow-visible"
    >
      {BURST_PARTICLES.map((p, i) => (
        <motion.span
          key={i}
          initial={{ x: 0, y: 0, scale: 0, rotate: 0, opacity: 1 }}
          animate={{
            x: p.x,
            y: p.y,
            scale: [0, 1.15, 0.9],
            rotate: p.rot,
            opacity: [1, 1, 0],
          }}
          transition={{
            duration: 0.85,
            delay: p.delay,
            ease: EASE_OUT,
          }}
          style={{
            position: "absolute",
            width: p.size,
            height: p.size * 0.6,
            borderRadius: 2,
            backgroundColor: p.color,
          }}
        />
      ))}
    </div>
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
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.24, ease: EASE_OUT }}
          className="overflow-hidden"
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
