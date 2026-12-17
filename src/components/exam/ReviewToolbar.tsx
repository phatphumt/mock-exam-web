"use client";

import React from "react";
import { Eye, EyeOff, Flag, Lock, Pencil, RotateCcw } from "lucide-react";
import type { GradeSummary, ReviewFilter } from "@/lib/grading";
import { formatPts } from "@/lib/grading";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import type { ExamUiStrings } from "./exam-ui";

interface ReviewToolbarProps {
  graded: boolean;
  reviewLocked: boolean;
  summary: GradeSummary;
  flaggedCount: number;
  isDecimal: boolean;
  isMixed: boolean;
  isEn: boolean;
  reviewFilter: ReviewFilter;
  onFilterChange: (filter: ReviewFilter) => void;
  onUnlockEdit: () => void;
  onRetryMissed: () => void;
  onHideResults: () => void;
  allSolutionsOpen?: boolean;
  onToggleAllSolutions?: () => void;
  compact?: boolean;
  UI: ExamUiStrings;
}

export function ReviewToolbar({
  graded,
  reviewLocked,
  summary,
  flaggedCount,
  isDecimal,
  isMixed,
  isEn,
  reviewFilter,
  onFilterChange,
  onUnlockEdit,
  onRetryMissed,
  onHideResults,
  allSolutionsOpen,
  onToggleAllSolutions,
  compact = false,
  UI,
}: ReviewToolbarProps) {
  const missedCount =
    summary.wrongQCount + summary.partialQCount + summary.unansweredQCount;

  // Before grading: show lightweight pre-grade Flag filter only when flags exist
  if (!graded) {
    if (flaggedCount === 0) return null;
    return (
      <div
        className={cn(
          "flex flex-wrap items-center gap-1.5",
          compact ? "mt-2.5 border-t border-border pt-2.5" : "mb-4"
        )}
      >
        {(
          [
            { key: "all" as const, label: UI.allFilter },
            {
              key: "flagged" as const,
              label: `${UI.flaggedFilter} (${flaggedCount})`,
            },
          ] as const
        ).map((item) => {
          const active = reviewFilter === item.key;
          return (
            <button
              key={item.key}
              type="button"
              aria-pressed={active}
              onClick={() => onFilterChange(item.key)}
              className={cn(
                "inline-flex h-7 cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border px-2.5 text-xs font-medium transition-colors",
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-foreground"
              )}
            >
              {item.key === "flagged" && (
                <Flag className="h-3 w-3" aria-hidden="true" />
              )}
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  const filterChips: {
    key: ReviewFilter;
    label: string;
    show: boolean;
  }[] = [
    { key: "all", label: UI.allFilter, show: true },
    {
      key: "wrong",
      label: `${UI.wrongLabel} (${summary.wrongQCount})`,
      show: summary.wrongQCount > 0,
    },
    {
      key: "partial",
      label: `${UI.partialLabel} (${summary.partialQCount})`,
      show: summary.partialQCount > 0,
    },
    {
      key: "unanswered",
      label: `${UI.unansweredLabel} (${summary.unansweredQCount})`,
      show: summary.unansweredQCount > 0,
    },
    {
      key: "flagged",
      label: `${UI.flaggedFilter} (${flaggedCount})`,
      show: flaggedCount > 0,
    },
  ];

  return (
    <div
      className={cn(
        "space-y-3",
        compact ? "mt-3 border-t border-border pt-3" : "mt-4 border-t border-primary/15 pt-4"
      )}
    >
      {/* Status + Breakdown strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          {reviewLocked && (
            <span className="inline-flex items-center gap-1 rounded border border-border bg-card px-2 py-0.5 font-medium text-foreground">
              <Lock className="h-3 w-3 text-primary" aria-hidden="true" />
              <span>{UI.reviewLocked}</span>
            </span>
          )}
          <span className="font-mono-tabular text-[var(--ok)]">
            {UI.correctLabel} {summary.correctQCount}
          </span>
          {summary.partialQCount > 0 && (
            <span className="font-mono-tabular text-[var(--warn)]">
              · {UI.partialLabel} {summary.partialQCount}
            </span>
          )}
          {summary.wrongQCount > 0 && (
            <span className="font-mono-tabular text-[var(--err)]">
              · {UI.wrongLabel} {summary.wrongQCount}
            </span>
          )}
          {summary.unansweredQCount > 0 && (
            <span className="font-mono-tabular text-muted-foreground">
              · {UI.unansweredLabel} {summary.unansweredQCount}
            </span>
          )}
        </div>

        {isMixed && (
          <span className="font-mono-tabular text-muted-foreground">
            {isEn ? "P1" : "ตอนที่ 1"} {formatPts(summary.part1Earned, isDecimal)}/
            {formatPts(summary.part1Max, isDecimal)} ·{" "}
            {isEn ? "P2" : "ตอนที่ 2"} {formatPts(summary.part2Earned, isDecimal)}/
            {formatPts(summary.part2Max, isDecimal)}
          </span>
        )}
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {filterChips
          .filter((c) => c.show)
          .map((chip) => {
            const active = reviewFilter === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                aria-pressed={active}
                onClick={() => onFilterChange(chip.key)}
                className={cn(
                  "font-mono-tabular inline-flex h-7 cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border px-2.5 text-xs font-medium transition-colors",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-foreground"
                )}
              >
                {chip.key === "flagged" && (
                  <Flag className="h-3 w-3" aria-hidden="true" />
                )}
                <span>{chip.label}</span>
              </button>
            );
          })}
      </div>

      {/* Review Actions */}
      <div className="flex flex-wrap items-center gap-2">
        {missedCount > 0 && (
          <Button
            type="button"
            size="sm"
            onClick={onRetryMissed}
            className="h-8 gap-1.5 text-xs"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            <span>{UI.retryMissed}</span>
          </Button>
        )}

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onUnlockEdit}
          className="h-8 gap-1.5 bg-card text-xs"
        >
          <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          <span>{UI.editAnswers}</span>
        </Button>

        {!compact && onToggleAllSolutions && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onToggleAllSolutions}
            className="h-8 gap-1.5 border-primary/40 bg-card text-xs text-primary hover:bg-primary hover:text-primary-foreground"
          >
            {allSolutionsOpen ? (
              <EyeOff className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <Eye className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            )}
            <span>{allSolutionsOpen ? UI.hideAllSol : UI.showAllSol}</span>
          </Button>
        )}

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onHideResults}
          className="h-8 text-xs text-muted-foreground hover:text-foreground"
        >
          {UI.hideResults}
        </Button>
      </div>
    </div>
  );
}
