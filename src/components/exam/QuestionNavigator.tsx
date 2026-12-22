"use client";

import React from "react";
import { Flag } from "lucide-react";
import { AnimatePresence } from "motion/react";
import type { ExamDetail } from "@/lib/types";
import {
  getPart1Status,
  getPart2Status,
  type AnswerMap,
  type QuestionGradeStatus,
} from "@/lib/grading";
import { cn } from "@/lib/utils";
import { PopIn, PressButton } from "../MotionPrimitives";
import type { ExamUiStrings } from "./exam-ui";

const CELL = {
  blank: "border-border text-muted-foreground hover:border-foreground hover:text-foreground",
  started: "border-foreground bg-secondary",
  done: "border-foreground bg-foreground text-background",
  ok: "border-ok bg-ok text-background",
  warn: "border-warn bg-warn text-background",
  err: "border-err bg-err text-background",
};

type JumpHandler = (index: number, id: string) => void;

interface NavCellProps {
  label: string;
  ariaLabel: string;
  stateCls: string;
  flagged: boolean;
  index: number;
  id: string;
  onJump: JumpHandler;
}

/** Takes the shared jump handler rather than its own closure, so only changed cells redraw */
const NavCell = React.memo(function NavCell({
  label,
  ariaLabel,
  stateCls,
  flagged,
  index,
  id,
  onJump,
}: NavCellProps) {
  return (
    <PressButton
      onClick={() => onJump(index, id)}
      aria-label={ariaLabel}
      className={cn(
        "tnum relative flex h-9 items-center justify-center rounded-lg border text-sm font-semibold",
        stateCls
      )}
    >
      {label}
      <AnimatePresence initial={false}>
        {flagged && (
          <PopIn
            from={0}
            exit={{ scale: 0 }}
            aria-hidden="true"
            className="absolute -right-1 -top-1 size-2.5 rounded-full bg-foreground ring-2 ring-background"
          />
        )}
      </AnimatePresence>
    </PressButton>
  );
});

function cellState(
  { status, answeredCount }: { status: QuestionGradeStatus; answeredCount: number },
  total: number,
  graded: boolean,
  isEn: boolean,
  UI: ExamUiStrings
): { cls: string; desc: string } {
  if (graded) {
    if (status === "correct") return { cls: CELL.ok, desc: UI.correctLabel };
    if (status === "partial") return { cls: CELL.warn, desc: UI.partialLabel };
    return {
      cls: CELL.err,
      desc: status === "unanswered" ? UI.unansweredLabel : UI.wrongLabel,
    };
  }
  if (answeredCount === 0) return { cls: CELL.blank, desc: isEn ? "unanswered" : "ยังไม่ตอบ" };
  if (answeredCount < total) {
    return { cls: CELL.started, desc: isEn ? "partially answered" : "ตอบบางส่วน" };
  }
  return { cls: CELL.done, desc: isEn ? "answered" : "ตอบแล้ว" };
}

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
  onJumpPart1: JumpHandler;
  onJumpPart2: JumpHandler;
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
  const flaggedDesc = isEn ? ", flagged" : ", ปักธง";

  return (
    <div className={cn("flex flex-col", isRail && "h-full")}>
      <p className="tnum mb-3 text-sm">
        {UI.answered} {doneItems} {UI.of} {totalItems}
        {flaggedCount > 0 && (
          <span className="ml-4 inline-flex items-center gap-1">
            <Flag className="size-3.5 fill-current" aria-hidden="true" />
            {UI.flaggedFilter} {flaggedCount}
          </span>
        )}
      </p>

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

          const { cls, desc } = cellState(res, res.totalSub, graded, isEn, UI);
          return (
            <NavCell
              key={q.id}
              label={String(q.num)}
              ariaLabel={`${isEn ? "Question" : "ข้อ"} ${q.num}: ${desc}${flagged ? flaggedDesc : ""}`}
              stateCls={cls}
              flagged={flagged}
              index={idx}
              id={String(q.num)}
              onJump={onJumpPart1}
            />
          );
        })}
      </div>

      {/* Part 2 Section (mixed exams) */}
      {exam.mode === "mixed" && exam.part2.length > 0 && (
        <div className="mt-5">
          <div className="mb-2 text-sm font-bold">
            {exam.part2Title || "Part 2"}
          </div>
          <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5">
            {exam.part2.map((p, idx) => {
              const key = `p2_${p.id}`;
              const flagged = Boolean(flags[key]);
              const res = getPart2Status(p, answers);
              const { cls, desc } = cellState(res, res.totalFields, graded, isEn, UI);
              return (
                <NavCell
                  key={p.id}
                  label={`${UI.part2Short}-${idx + 1}`}
                  ariaLabel={`${p.title}: ${desc}${flagged ? flaggedDesc : ""}`}
                  stateCls={cls}
                  flagged={flagged}
                  index={idx}
                  id={p.id}
                  onJump={onJumpPart2}
                />
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
