"use client";

import React from "react";
import type { ExamDetail, Part1Question, Part2Problem } from "@/lib/types";
import {
  formatPts,
  getChoiceLabels,
  getMcqAnswer,
  getPart1Status,
  getPart2Status,
  type AnswerMap,
} from "@/lib/grading";
import { cn } from "@/lib/utils";
import { PressButton } from "../MotionPrimitives";
import { RichContent } from "../RichContent";
import {
  FlagButton,
  optionClass,
  Part2Fields,
  SolutionToggle,
  StatementSolutions,
  statusTextClass,
  TrueFalse,
} from "./answer-parts";
import type { ExamUiStrings } from "./exam-ui";

interface CardBaseProps {
  answers: AnswerMap;
  answerSig: string;
  flagKey: string;
  flagged: boolean;
  graded: boolean;
  reviewLocked: boolean;
  isEn: boolean;
  isDecimal: boolean;
  UI: ExamUiStrings;
  solOpen: boolean;
  onToggleFlag: (key: string) => void;
  onToggleSol: (key: string) => void;
  renderDiagram: (item: { svg?: string; diagram?: string }) => React.ReactNode;
}

function statusLabel(status: string, UI: ExamUiStrings): string {
  if (status === "correct") return UI.correctLabel;
  if (status === "partial") return UI.partialLabel;
  if (status === "wrong") return UI.wrongLabel;
  return UI.unansweredLabel;
}

function Score({
  graded,
  status,
  earned,
  max,
  isDecimal,
  UI,
}: {
  graded: boolean;
  status: string;
  earned: number;
  max: number;
  isDecimal: boolean;
  UI: ExamUiStrings;
}) {
  if (!graded) {
    return (
      <span className="tnum text-sm text-muted-foreground">
        {formatPts(max, isDecimal)} {UI.ptsUnit}
      </span>
    );
  }
  return (
    <span className={cn("tnum text-sm font-bold", statusTextClass(status))}>
      {statusLabel(status, UI)} {formatPts(earned, isDecimal)}/
      {formatPts(max, isDecimal)}
    </span>
  );
}

export const Part1Card = React.memo(
  function Part1Card({
    exam,
    q,
    answers,
    flagKey,
    flagged,
    graded,
    reviewLocked,
    isEn,
    isDecimal,
    UI,
    solOpen,
    onToggleFlag,
    onToggleSol,
    onToggleMcq,
    onToggleMtf,
    renderDiagram,
  }: CardBaseProps & {
    exam: ExamDetail;
    q: Part1Question;
    onToggleMcq: (num: number, val: string | number) => void;
    onToggleMtf: (num: number, label: string, val: "T" | "F") => void;
  }) {
    const res = getPart1Status(exam, q, answers);
    const labels = getChoiceLabels(exam, q);
    const picked = getMcqAnswer(answers, q.num);

    return (
      <section
        id={`q-card-${q.num}`}
        aria-label={`${isEn ? "Question" : "ข้อ"} ${q.num}`}
        className="cv-card scroll-mt-16 border-t border-border py-7 sm:grid sm:grid-cols-[72px_minmax(0,1fr)]"
      >
        <div className="mb-2 flex items-center justify-between sm:mb-0 sm:block">
          <span className="display tnum block text-2xl leading-none sm:text-3xl">
            {q.num}
          </span>
          <div className="flex items-center sm:-ml-2.5 sm:mt-1">
            <FlagButton
              flagged={flagged}
              label={`${UI.flagLabel} ${q.num}`}
              onToggle={() => onToggleFlag(flagKey)}
            />
          </div>
        </div>

        <div className="min-w-0">
          <RichContent html={q.stem} className="mb-4 text-[1.0625rem] font-medium" />

          {Array.isArray(q.statements) && q.statements.length > 0 && (
            <ul className="mb-4 list-disc space-y-1 pl-5">
              {q.statements.map((st, idx) => (
                <li key={idx}>
                  <RichContent html={st} inline />
                </li>
              ))}
            </ul>
          )}

          {renderDiagram(q)}

          {q.promptEnd && (
            <RichContent html={q.promptEnd} className="mb-4 text-[1.0625rem] font-medium" />
          )}

          {exam.mode === "mtf" ? (
            <>
              <p className="mb-1 text-sm text-muted-foreground">
                {q.leadIn || exam.defaultLeadIn || "ข้อความต่อไปนี้ถูกหรือผิด"}
              </p>
              <div className="divide-y divide-border">
                {(q.stmts || []).map((s) => (
                  <div key={s.label} className="flex items-start gap-3 py-3">
                    <span className="w-5 shrink-0 pt-1 font-bold">{s.label}</span>
                    <RichContent html={s.html} className="min-w-0 flex-1 pt-1" />
                    <TrueFalse
                      num={q.num}
                      label={s.label}
                      chosen={answers[`${q.num}_${s.label}`]}
                      answerKey={s.key}
                      graded={graded}
                      disabled={reviewLocked}
                      onToggle={onToggleMtf}
                    />
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div
              role="group"
              aria-label={`${isEn ? "Choices for question" : "ตัวเลือกข้อ"} ${q.num}`}
              className="space-y-1 sm:-ml-3"
            >
              {(q.choices || []).map((txt, idx) => {
                const val = labels[idx];
                const selected = String(picked) === String(val);
                const isKey = String(val) === String(q.answer);
                const note = !graded
                  ? ""
                  : isKey
                    ? UI.keyPrefix
                    : selected
                      ? UI.yourAnswer
                      : "";
                return (
                  <PressButton
                    press={0.98}
                    key={idx}
                    type="button"
                    disabled={reviewLocked}
                    aria-pressed={selected}
                    onClick={() => onToggleMcq(q.num, val)}
                    className={cn(
                      "flex w-full items-baseline gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors",
                      optionClass({ selected, isKey, graded }),
                      !selected && !(graded && isKey) && "border-transparent hover:border-transparent",
                      graded && !selected && !isKey && "text-foreground"
                    )}
                  >
                    <span className="w-5 shrink-0 font-bold">{val}</span>
                    <RichContent html={txt} inline className="min-w-0 flex-1" />
                    {note && <span className="shrink-0 text-sm font-bold">{note}</span>}
                  </PressButton>
                );
              })}
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-start justify-between gap-x-6">
            {graded ? (
              <SolutionToggle
                open={solOpen}
                onToggle={() => onToggleSol(flagKey)}
                UI={UI}
                className="order-2 w-full"
              >
                {exam.mode === "mtf" ? (
                  <StatementSolutions stmts={q.stmts || []} isEn={isEn} />
                ) : (
                  <>
                    <p className="font-bold">
                      {UI.keyPrefix} {q.answer}
                    </p>
                    <RichContent html={q.solutionHtml || ""} />
                  </>
                )}
              </SolutionToggle>
            ) : null}
            <Score
              graded={graded}
              status={res.status}
              earned={res.earned}
              max={res.max}
              isDecimal={isDecimal}
              UI={UI}
            />
          </div>
        </div>
      </section>
    );
  },
  (prev, next) =>
    prev.answerSig === next.answerSig &&
    prev.flagged === next.flagged &&
    prev.graded === next.graded &&
    prev.reviewLocked === next.reviewLocked &&
    prev.solOpen === next.solOpen &&
    prev.q === next.q &&
    prev.UI === next.UI
);

export const Part2Card = React.memo(
  function Part2Card({
    p,
    answers,
    flagKey,
    flagged,
    graded,
    reviewLocked,
    isEn,
    isDecimal,
    resetCount,
    UI,
    solOpen,
    onToggleFlag,
    onToggleSol,
    onChangeField,
    renderDiagram,
  }: CardBaseProps & {
    p: Part2Problem;
    resetCount: number;
    onChangeField: (fieldId: string, val: string) => void;
  }) {
    const res = getPart2Status(p, answers);

    return (
      <section
        id={`p2-card-${p.id}`}
        aria-label={p.title}
        className="cv-card scroll-mt-16 border-t border-border py-7"
      >
        <div className="mb-3 flex items-start justify-between gap-4">
          <h3 className="text-lg font-bold">{p.title}</h3>
          <FlagButton
            flagged={flagged}
            label={`${UI.flagLabel} ${p.title}`}
            onToggle={() => onToggleFlag(flagKey)}
          />
        </div>

        <RichContent html={p.stem} className="mb-5 text-[1.0625rem]" />
        {renderDiagram(p)}

        <Part2Fields
          fields={p.fields}
          answers={answers}
          graded={graded}
          reviewLocked={reviewLocked}
          isEn={isEn}
          resetCount={resetCount}
          UI={UI}
          onChange={onChangeField}
        />

        <div className="mt-4">
          <Score
            graded={graded}
            status={res.status}
            earned={res.earned}
            max={p.totalPts}
            isDecimal={isDecimal}
            UI={UI}
          />
          {graded && p.solutionHtml && (
            <SolutionToggle open={solOpen} onToggle={() => onToggleSol(flagKey)} UI={UI}>
              <RichContent html={p.solutionHtml} />
            </SolutionToggle>
          )}
        </div>
      </section>
    );
  },
  (prev, next) =>
    prev.answerSig === next.answerSig &&
    prev.flagged === next.flagged &&
    prev.graded === next.graded &&
    prev.reviewLocked === next.reviewLocked &&
    prev.solOpen === next.solOpen &&
    prev.resetCount === next.resetCount &&
    prev.p === next.p &&
    prev.UI === next.UI
);
