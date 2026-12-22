"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, m, type Variants } from "motion/react";
import { PIN_LENGTH } from "@/lib/site-lock";
import { POP_SPRING, PRESS_SPRING } from "@/lib/springs";
import { cn } from "@/lib/utils";

type Phase = "typing" | "checking" | "wrong" | "open";

export const SHAKE_MS = 450;
const OPEN_MS = 750;
/** How long a digit shows before it turns into a dot */
const REVEAL_MS = 500;

const box: Variants = {
  hidden: { scale: 0, y: 24 },
  typing: (i: number) => ({ scale: 1, y: 0, transition: { ...POP_SPRING, delay: i * 0.04 } }),
  // A wave runs along the boxes while the PIN is checked, and a taller one when it is right
  checking: (i: number) => ({
    scale: 1,
    y: [0, -8, 0],
    transition: { duration: 0.45, delay: i * 0.07, repeat: Infinity, repeatDelay: 0.35 },
  }),
  wrong: { scale: 1, y: 0 },
  open: (i: number) => ({
    y: [0, -22, 0],
    scale: [1, 1.12, 1],
    transition: { duration: 0.36, delay: i * 0.05 },
  }),
};

/** Digits only, accepting Thai numerals */
function toDigits(value: string): string {
  return value
    .replace(/[๐-๙]/g, (d) => String(d.charCodeAt(0) - 0x0e50))
    .replace(/\D/g, "")
    .slice(0, PIN_LENGTH);
}

/**
 * PIN state for a panel holding <PinBoxes>. Set the panel's `animate` to `phase`:
 * the boxes inside follow it.
 */
export function usePinEntry({ manage = false, onOpen }: { manage?: boolean; onOpen: () => void }) {
  const [pin, setPin] = useState("");
  const [revealed, setRevealed] = useState(-1);
  const [phase, setPhase] = useState<Phase>("typing");
  const [message, setMessage] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (revealed < 0) return;
    const timer = setTimeout(() => setRevealed(-1), REVEAL_MS);
    return () => clearTimeout(timer);
  }, [revealed, pin]);

  const reject = (text: string) => {
    setMessage(text);
    setPhase("wrong");
    setTimeout(() => {
      setPin("");
      setPhase("typing");
      inputRef.current?.focus();
    }, SHAKE_MS);
  };

  const check = async (value: string) => {
    setPhase("checking");
    try {
      const res = await fetch("/api/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: value, manage }),
      });
      if (res.ok) {
        setPhase("open");
        setTimeout(onOpen, OPEN_MS);
        return;
      }
      const data = await res.json().catch(() => ({}));
      const minutes = Math.ceil((data.retryAfterSeconds ?? 60) / 60);
      if (res.status === 429 || data.triesLeft === 0) {
        reject(`ใส่ผิดหลายครั้ง ลองใหม่ในอีก ${minutes} นาที`);
      } else if (res.status === 401) {
        reject(`PIN ไม่ถูกต้อง ลองได้อีก ${data.triesLeft} ครั้ง`);
      } else if (res.status === 503) {
        reject("ยังไม่ได้ตั้ง SITE_PIN บนเซิร์ฟเวอร์");
      } else {
        reject("ตรวจ PIN ไม่สำเร็จ ลองใหม่อีกครั้ง");
      }
    } catch {
      reject("เชื่อมต่อไม่สำเร็จ ลองใหม่อีกครั้ง");
    }
  };

  const change = (value: string) => {
    if (phase !== "typing") return;
    const next = toDigits(value);
    if (next === pin) return;
    setRevealed(next.length > pin.length ? next.length - 1 : -1);
    setPin(next);
    if (next) setMessage("");
    if (next.length === PIN_LENGTH) void check(next);
  };

  return { pin, revealed, phase, message, inputRef, change };
}

export function PinBoxes({
  pin,
  revealed,
  phase,
  message,
  inputRef,
  change,
}: ReturnType<typeof usePinEntry>) {
  const [focused, setFocused] = useState(false);

  return (
    <>
      <div className="relative">
        <div aria-hidden="true" className="grid grid-cols-6 gap-2">
          {Array.from({ length: PIN_LENGTH }, (_, i) => {
            const digit = pin[i];
            const active = focused && phase === "typing" && i === pin.length;
            return (
              <m.div
                key={i}
                custom={i}
                variants={box}
                className={cn(
                  "grid h-14 place-items-center rounded-lg border text-2xl font-bold transition-colors",
                  phase === "wrong"
                    ? "border-err text-err"
                    : phase === "open"
                      ? "border-foreground bg-foreground text-background"
                      : digit
                        ? "border-foreground"
                        : "border-input",
                  active && "border-foreground ring-2 ring-foreground"
                )}
              >
                <AnimatePresence mode="popLayout" initial={false}>
                  {digit && (
                    <m.span
                      key={i === revealed ? "digit" : "dot"}
                      initial={{ scale: 0, y: i === revealed ? 18 : 0 }}
                      animate={{ scale: 1, y: 0, transition: PRESS_SPRING }}
                      exit={{ scale: 0, transition: { duration: 0.1 } }}
                      className={i === revealed ? "tnum leading-none" : "size-3.5 rounded-full bg-current"}
                    >
                      {i === revealed && digit}
                    </m.span>
                  )}
                </AnimatePresence>
              </m.div>
            );
          })}
        </div>

        {/* One real field over the boxes, so typing, pasting and phone keypads all work */}
        <input
          ref={inputRef}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          aria-label={`PIN ${PIN_LENGTH} หลัก`}
          aria-describedby="pin-message"
          aria-invalid={Boolean(message)}
          value={pin}
          onChange={(e) => change(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          className="absolute inset-0 size-full cursor-pointer text-base opacity-0"
        />
      </div>

      <p id="pin-message" role="alert" className="mt-3 min-h-6 text-sm font-semibold text-err">
        {message}
      </p>
    </>
  );
}
