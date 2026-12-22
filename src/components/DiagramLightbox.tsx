"use client";

import React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface DiagramLightboxProps {
  html: string;
  isEn: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DiagramLightbox({ html, isEn, open, onOpenChange }: DiagramLightboxProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        aria-describedby={undefined}
        className="max-h-[90vh] w-[94vw] max-w-[94vw] figure-plate overflow-auto p-5 sm:max-w-[900px] sm:p-8"
      >
        <DialogHeader className="sr-only">
          <DialogTitle>{isEn ? "Enlarged diagram" : "แผนภาพขยาย"}</DialogTitle>
        </DialogHeader>
        <div
          className="diagram-wrap diagram-lightbox-svg !my-0 pt-2"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      </DialogContent>
    </Dialog>
  );
}
