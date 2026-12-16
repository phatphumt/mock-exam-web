"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X, ZoomIn } from "lucide-react";
import { EASE_OUT, SPRING_SNAPPY } from "./MotionPrimitives";

interface DiagramFigureProps {
  html: string;
  isEn?: boolean;
}

export const DiagramFigure = React.memo(function DiagramFigure({
  html,
  isEn = false,
}: DiagramFigureProps) {
  const [zoomed, setZoomed] = useState(false);

  const isSvgDiagram = html.includes("<svg");

  useEffect(() => {
    if (!zoomed) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoomed(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoomed]);

  if (!html) return null;

  // HTML data tables (e.g. <table class="dt">) render cleanly in a scrollable booktabs wrapper
  if (!isSvgDiagram) {
    return (
      <div
        className="diagram-wrap"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  // SVG diagrams sit in a crisp paper frame with tap-to-zoom lightbox
  return (
    <>
      <div className="my-4">
        <div
          role="button"
          tabIndex={0}
          aria-label={isEn ? "Zoom diagram" : "ขยายแผนภาพ"}
          onClick={() => setZoomed(true)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setZoomed(true);
            }
          }}
          className="group relative cursor-zoom-in rounded-lg border border-[var(--hairline)] bg-[var(--surface-subtle)] p-4 transition-colors duration-150 hover:border-[var(--border)]"
        >
          <div
            className="diagram-wrap !my-0"
            dangerouslySetInnerHTML={{ __html: html }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 top-2.5 inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--hairline)] bg-[var(--paper)]/90 text-[var(--muted)] opacity-0 shadow-[var(--shadow-sm)] transition-opacity duration-150 group-hover:opacity-100"
          >
            <ZoomIn className="h-4 w-4" strokeWidth={1.5} />
          </span>
        </div>
      </div>

      <AnimatePresence>
        {zoomed && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={isEn ? "Enlarged diagram" : "แผนภาพขยาย"}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: EASE_OUT }}
            onClick={() => setZoomed(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs sm:p-8"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 4 }}
              transition={SPRING_SNAPPY}
              onClick={(e) => e.stopPropagation()}
              className="relative max-h-[90vh] max-w-[94vw] overflow-auto rounded-2xl border border-[var(--hairline)] bg-[var(--paper)] p-5 shadow-lg sm:p-8"
            >
              <button
                type="button"
                aria-label={isEn ? "Close zoom" : "ปิดหน้าต่างขยาย"}
                onClick={() => setZoomed(false)}
                className="absolute right-3 top-3 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-[var(--border)] bg-[var(--paper)] text-[var(--secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--ink)]"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
              <div
                className="diagram-wrap diagram-lightbox-svg !my-0 pt-4"
                dangerouslySetInnerHTML={{ __html: html }}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
});
