"use client";

import React from "react";
import type { GradeSummary, ReviewFilter } from "@/lib/grading";
import { formatPts } from "@/lib/grading";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PressButton } from "../MotionPrimitives";
import type { ExamUiStrings } from "./exam-ui";

interface ReviewToolbarProps {
  graded: boolean;
  summary: GradeSummary;
  flaggedCount: number;
  isDecimal: boolean;
  isMixed: boolean;
  isEn: boolean;
  reviewFilter: ReviewFilter;
  onFilterChange: (filter: ReviewFilter) => void;
  onUnlockEdit: () => void;
  onRetryMissed: () => void;
  allSolutionsOpen?: boolean;
  onToggleAllSolutions?: () => void;
  compact?: boolean;
  UI: ExamUiStrings;
}

export function ReviewToolbar({
  graded,
  summary,
  flaggedCount,
  isDecimal,
  isMixed,
  isEn,
  reviewFilter,
  onFilterChange,
  onUnlockEdit,
  onRetryMissed,
  allSolutionsOpen,
  onToggleAllSolutions,
  compact = false,
  UI,
}: ReviewToolbarProps) {
  const missedCount =
    summary.wrongQCount + summary.partialQCount + summary.unansweredQCount;

  if (!graded && flaggedCount === 0) return null;

  const filters: { key: ReviewFilter; label: string; count: number }[] = graded
    ? [
        { key: "wrong", label: UI.wrongLabel, count: summary.wrongQCount },
        { key: "partial", label: UI.partialLabel, count: summary.partialQCount },
        { key: "unanswered", label: UI.unansweredLabel, count: summary.unansweredQCount },
        { key: "correct", label: UI.correctLabel, count: summary.correctQCount },
        { key: "flagged", label: UI.flaggedFilter, count: flaggedCount },
      ]
    : [{ key: "flagged", label: UI.flaggedFilter, count: flaggedCount }];

  return (
    <div className={compact ? "mt-2" : "mb-6"}>
      {graded && isMixed && (
        <p className="tnum mb-2 flex gap-5 text-sm text-muted-foreground">
          <span>
            {isEn ? "Part 1" : "ตอนที่ 1"} {formatPts(summary.part1Earned, isDecimal)}/
            {formatPts(summary.part1Max, isDecimal)}
          </span>
          <span>
            {isEn ? "Part 2" : "ตอนที่ 2"} {formatPts(summary.part2Earned, isDecimal)}/
            {formatPts(summary.part2Max, isDecimal)}
          </span>
        </p>
      )}

      <div role="group" aria-label={isEn ? "Filter questions" : "กรองข้อ"} className="flex flex-wrap gap-x-5">
        {[{ key: "all" as ReviewFilter, label: UI.allFilter, count: -1 }, ...filters]
          .filter((f) => f.count !== 0)
          .map((f) => (
            <PressButton
              key={f.key}
              type="button"
              aria-pressed={reviewFilter === f.key}
              onClick={() => onFilterChange(f.key)}
              className={cn(
                "tnum border-b-2 py-1.5 text-sm",
                reviewFilter === f.key
                  ? "border-foreground font-bold"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              {f.label}
              {f.count > 0 && ` ${f.count}`}
            </PressButton>
          ))}
      </div>

      {graded && (
        <div className="mt-3 flex flex-wrap gap-2">
          {compact && (
            <>
              {missedCount > 0 && (
                <Button type="button" size="sm" onClick={onRetryMissed}>
                  {UI.retryMissed}
                </Button>
              )}
              <Button type="button" variant="outline" size="sm" onClick={onUnlockEdit}>
                {UI.editAnswers}
              </Button>
            </>
          )}
          {onToggleAllSolutions && (
            <Button type="button" variant="outline" size="sm" onClick={onToggleAllSolutions}>
              {allSolutionsOpen ? UI.hideAllSol : UI.showAllSol}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
