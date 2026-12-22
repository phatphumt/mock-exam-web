"use client";

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PressButton } from "../MotionPrimitives";
import type { ExamUiStrings } from "./exam-ui";

export const DEFAULT_PAGE_SIZE = 25;
/** 0 shows every question */
const PAGE_SIZES = [DEFAULT_PAGE_SIZE, 50, 0];

interface PagerProps {
  page: number;
  pageSize: number;
  totalPages: number;
  totalQuestions: number;
  isEn: boolean;
  UI: ExamUiStrings;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}

export function Pager({
  page,
  pageSize,
  totalPages,
  totalQuestions,
  isEn,
  UI,
  onPageChange,
  onPageSizeChange,
}: PagerProps) {
  const first = pageSize === 0 ? 1 : (page - 1) * pageSize + 1;
  const last = pageSize === 0 ? totalQuestions : Math.min(totalQuestions, page * pageSize);

  return (
    <nav
      aria-label={isEn ? "Question pages" : "หน้าข้อสอบ"}
      className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-3"
    >
      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={UI.prev}
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="-ml-2.5"
        >
          <ChevronLeft aria-hidden="true" />
        </Button>
        <span className="tnum text-sm font-semibold">
          {first}–{last} {UI.of} {totalQuestions}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={UI.next}
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
      <div
        role="group"
        aria-label={isEn ? "Questions per page" : "จำนวนข้อต่อหน้า"}
        className="flex items-center gap-4 text-sm"
      >
        <span className="text-muted-foreground">{isEn ? "Per page" : "หน้าละ"}</span>
        {PAGE_SIZES.map((size) => (
          <PressButton
            key={size}
            aria-pressed={pageSize === size}
            onClick={() => onPageSizeChange(size)}
            className={
              pageSize === size
                ? "tnum border-b-2 border-foreground py-1 font-bold"
                : "tnum border-b-2 border-transparent py-1 text-muted-foreground hover:text-foreground"
            }
          >
            {size === 0 ? UI.allPages : size}
          </PressButton>
        ))}
      </div>
    </nav>
  );
}
