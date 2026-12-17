"use client";

import React from "react";
import { Flag } from "lucide-react";
import type { ExamDetail } from "@/lib/types";
import {
  getPart1Status,
  getPart2Status,
  type AnswerMap,
} from "@/lib/grading";
import { cn } from "@/lib/utils";
import type { ExamUiStrings } from "./exam-ui";

interface NavCellProps {
  label: string;
  ariaLabel: string;
  stateCls: string;
  flagged: boolean;
  compactText?: boolean;
  onSelect: () => void;
}

const NavCell = React.memo(function NavCell({
  label,
  ariaLabel,
  stateCls,
  flagged,
  compactText = false,
  onSelect,
}: NavCellProps) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-label={ariaLabel}
      className={cn(
        "font-mono-tabular relative flex h-8 cursor-pointer items-center justify-center rounded-md border font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
        compactText ? "text-[11px]" : "text-xs",
        stateCls
      )}
    >
      <span>{label}</span>
      {flagged && (
        <span
          aria-hidden="true"
          className="absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-[var(--flag)] ring-1 ring-card"
        />
      )}
    </button>
  );
});

interface QuestionNavigatorProps {
  exam: ExamDetail;
  answers: AnswerMap;
  flags: Record<string, boolean>;
  graded: boolean;
  isEn: boolean;
  UI: ExamUiStrings;
  variant: "rail" | "compact";
  doneItems: number;
  totalItems: number;
  flaggedCount: number;
  onJumpPart1: (index: number, num: number) => void;
  onJumpPart2: (problemId: string) => void;
}

export function QuestionNavigator({
  exam,
  answers,
  flags,
  graded,
  isEn,
  UI,
  variant,
  doneItems,
  totalItems,
  flaggedCount,
  onJumpPart1,
  onJumpPart2,
}: QuestionNavigatorProps) {
  const isRail = variant === "rail";

  return (
    <div className={cn("flex flex-col", isRail && "h-full")}>
      {/* Header summary */}
      <div className="mb-3 flex items-center justify-between gap-2 text-xs">
        <span className="font-medium text-foreground">
          {UI.answered}{" "}
          <span className="font-mono-tabular font-semibold text-primary">
            {doneItems}/{totalItems}
          </span>
        </span>
        {flaggedCount > 0 && (
          <span className="font-mono-tabular inline-flex items-center gap-1 rounded bg-[var(--flag-bg)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--flag)]">
            <Flag className="h-3 w-3 fill-current" aria-hidden="true" />
            {flaggedCount}
          </span>
        )}
      </div>

      {/* Part 1 Grid */}
      <div
        className={cn(
          "grid gap-1.5",
          isRail ? "grid-cols-5" : "grid-cols-6 sm:grid-cols-8"
        )}
      >
        {exam.questions.map((q, idx) => {
          const flagged = Boolean(flags[`p1_${q.num}`]);
          const res = getPart1Status(exam, q, answers);

          let cellCls =
            "border-border bg-card text-muted-foreground hover:border-primary/60 hover:text-foreground";
          let stateDesc = isEn ? "unanswered" : "ยังไม่ตอบ";

          if (graded) {
            if (res.status === "correct") {
              cellCls =
                "border-[var(--ok-border)] bg-[var(--ok-bg)] text-[var(--ok)]";
              stateDesc = UI.correctLabel;
            } else if (res.status === "partial") {
              cellCls =
                "border-[var(--warn-border)] bg-[var(--warn-bg)] text-[var(--warn)]";
              stateDesc = UI.partialLabel;
            } else {
              cellCls =
                "border-[var(--err-border)] bg-[var(--err-bg)] text-[var(--err)]";
              stateDesc =
                res.status === "unanswered"
                  ? UI.unansweredLabel
                  : UI.wrongLabel;
            }
          } else if (
            exam.mode === "mtf" &&
            res.answeredCount === res.totalSub &&
            res.totalSub > 0
          ) {
            cellCls = "border-primary bg-accent font-semibold text-primary";
            stateDesc = isEn ? "answered" : "ตอบครบแล้ว";
          } else if (exam.mode === "mtf" && res.answeredCount > 0) {
            cellCls = "border-foreground/35 bg-secondary text-foreground";
            stateDesc = isEn ? "partially answered" : "ตอบบางส่วน";
          } else if (res.answeredCount > 0) {
            cellCls = "border-primary bg-accent font-semibold text-primary";
            stateDesc = isEn ? "answered" : "ตอบแล้ว";
          }

          return (
            <NavCell
              key={q.id}
              label={String(q.num)}
              ariaLabel={`${isEn ? "Question" : "ข้อ"} ${q.num}: ${stateDesc}${
                flagged ? (isEn ? ", flagged" : ", ปักธง") : ""
              }`}
              stateCls={cellCls}
              flagged={flagged}
              onSelect={() => onJumpPart1(idx, q.num)}
            />
          );
        })}
      </div>

      {/* Part 2 Section (mixed exams) */}
      {exam.mode === "mixed" && exam.part2.length > 0 && (
        <div className="mt-3 border-t border-border pt-3">
          <div className="mb-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            {exam.part2Title || "Part 2"}
          </div>
          <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5">
            {exam.part2.map((p, idx) => {
              const key = `p2_${p.id}`;
              const flagged = Boolean(flags[key]);
              const res = getPart2Status(p, answers);
              let cellCls =
                "border-border bg-card text-muted-foreground hover:border-primary/60 hover:text-foreground";
              if (graded) {
                if (res.status === "correct") {
                  cellCls =
                    "border-[var(--ok-border)] bg-[var(--ok-bg)] text-[var(--ok)]";
                } else if (res.status === "partial") {
                  cellCls =
                    "border-[var(--warn-border)] bg-[var(--warn-bg)] text-[var(--warn)]";
                } else {
                  cellCls =
                    "border-[var(--err-border)] bg-[var(--err-bg)] text-[var(--err)]";
                }
              } else if (
                res.answeredCount === res.totalFields &&
                res.totalFields > 0
              ) {
                cellCls = "border-primary bg-accent font-semibold text-primary";
              } else if (res.answeredCount > 0) {
                cellCls = "border-foreground/35 bg-secondary text-foreground";
              }

              return (
                <NavCell
                  key={p.id}
                  label={`${UI.part2Short}-${idx + 1}`}
                  ariaLabel={`${p.title}${flagged ? (isEn ? ", flagged" : ", ปักธง") : ""}`}
                  stateCls={cellCls}
                  flagged={flagged}
                  compactText
                  onSelect={() => onJumpPart2(p.id)}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-border pt-2.5 text-[11px] text-muted-foreground">
        {!graded ? (
          <>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-xs border border-primary bg-accent" />
              {isEn ? "Answered" : "ตอบแล้ว"}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-xs border border-border bg-card" />
              {isEn ? "Blank" : "ยังไม่ตอบ"}
            </span>
          </>
        ) : (
          <>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-xs border border-[var(--ok-border)] bg-[var(--ok-bg)]" />
              {UI.correctLabel}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-xs border border-[var(--err-border)] bg-[var(--err-bg)]" />
              {UI.wrongLabel}
            </span>
          </>
        )}
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-[var(--flag)]" />
          {UI.flaggedFilter}
        </span>
      </div>
    </div>
  );
}
