"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, Share } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PopIn } from "./MotionPrimitives";

interface ShareButtonProps {
  slug: string;
  title: string;
  isEn?: boolean;
  /** Hide the text label on small screens */
  compact?: boolean;
  className?: string;
}

export function ShareButton({ slug, title, isEn = false, compact = false, className }: ShareButtonProps) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const share = async () => {
    const url = `${window.location.origin}/share/${slug}`;

    // Phones and tablets get their own share menu (LINE, Discord, ...); computers copy the link
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setStatus("copied");
    } catch {
      setStatus("failed");
      window.prompt(isEn ? "Copy this link" : "คัดลอกลิงก์นี้", url);
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus("idle"), 2000);
  };

  const idle = isEn ? "Share" : "แชร์";
  const text = status === "copied" ? (isEn ? "Link copied" : "คัดลอกลิงก์แล้ว") : idle;

  return (
    <Button type="button" variant="ghost" size="sm" onClick={share} aria-label={`${idle} ${title}`} className={className}>
      {status === "copied" ? <PopIn><Check aria-hidden="true" /></PopIn> : <Share aria-hidden="true" />}
      <span aria-live="polite" className={compact && status === "idle" ? "hidden sm:inline" : undefined}>
        {text}
      </span>
    </Button>
  );
}
