"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import { Maximize2 } from "lucide-react";
// Most visits never enlarge a figure
const DiagramLightbox = dynamic(
  () => import("./DiagramLightbox").then((mod) => mod.DiagramLightbox),
  { ssr: false }
);

interface DiagramFigureProps {
  html: string;
  isEn?: boolean;
}

export const DiagramFigure = React.memo(function DiagramFigure({
  html,
  isEn = false,
}: DiagramFigureProps) {
  const [zoomed, setZoomed] = useState(false);
  const [opened, setOpened] = useState(false);

  const zoom = () => {
    setOpened(true);
    setZoomed(true);
  };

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

  // SVG diagrams open in a larger view when tapped
  return (
    <>
      <div className="my-4">
        <div
          role="button"
          tabIndex={0}
          aria-label={isEn ? "Zoom diagram" : "ขยายแผนภาพ"}
          onClick={zoom}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              zoom();
            }
          }}
          className="figure-plate relative cursor-zoom-in rounded-lg p-1 dark:p-4"
        >
          <div
            className="diagram-wrap !my-0"
            dangerouslySetInnerHTML={{ __html: html }}
          />
          <Maximize2
            aria-hidden="true"
            className="pointer-events-none absolute right-2 top-2 size-4 text-muted-foreground"
          />
        </div>
      </div>

      {opened && (
        <DiagramLightbox html={html} isEn={isEn} open={zoomed} onOpenChange={setZoomed} />
      )}
    </>
  );
});
