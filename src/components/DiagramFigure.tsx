"use client";

import React, { useState } from "react";
import { ZoomIn } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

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
          className="group relative cursor-zoom-in rounded-lg border border-border bg-muted/40 p-4 transition-colors duration-150 hover:border-primary/40"
        >
          <div
            className="diagram-wrap !my-0"
            dangerouslySetInnerHTML={{ __html: html }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 top-2.5 inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-card/90 text-muted-foreground opacity-85 shadow-xs transition-opacity duration-150 sm:opacity-0 sm:group-hover:opacity-100"
          >
            <ZoomIn className="h-4 w-4" strokeWidth={1.5} />
          </span>
        </div>
      </div>

      <Dialog open={zoomed} onOpenChange={setZoomed}>
        <DialogContent className="max-h-[90vh] w-[94vw] max-w-[94vw] overflow-auto p-5 sm:max-w-[900px] sm:p-8">
          <DialogHeader className="sr-only">
            <DialogTitle>
              {isEn ? "Enlarged diagram" : "แผนภาพขยาย"}
            </DialogTitle>
          </DialogHeader>
          <div
            className="diagram-wrap diagram-lightbox-svg !my-0 pt-2"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        </DialogContent>
      </Dialog>
    </>
  );
});
