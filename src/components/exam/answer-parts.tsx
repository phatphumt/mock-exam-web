"use client";

import React from "react";
import dynamic from "next/dynamic";
import { Flag } from "lucide-react";
import type { Part2Field } from "@/lib/types";
import { checkPart2Field, type AnswerMap } from "@/lib/grading";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { AnimatedAccordion, PressButton } from "../MotionPrimitives";
import { RichContent } from "../RichContent";
import type { ExamUiStrings } from "./exam-ui";

// Only some fill-in questions have a dropdown
const SelectField = dynamic(() => import("./SelectField").then((mod) => mod.SelectField));

/**
 * One rule for every answer control: a solid fill is what you picked,
 * an outline is the key. Colour only appears once the exam is graded.
 */
export function optionClass({
  selected,
  isKey,
  graded,
}: {
  selected: boolean;
  isKey: boolean;
  graded: boolean;
}): string {
  if (!graded) {
    return selected
      ? "border-foreground bg-foreground text-background"
      : "border-input hover:border-foreground hover:bg-muted";
  }
  if (selected) {
    return isKey
      ? "border-ok bg-ok text-background"
      : "border-err bg-err text-background";
  }
  return isKey
    ? "border-ok text-ok ring-1 ring-inset ring-ok"
    : "border-border text-muted-foreground";
}

export function statusTextClass(status: string): string {
  if (status === "correct") return "text-ok";
  if (status === "partial") return "text-warn";
  return "text-err";
}

export function FlagButton({
  flagged,
  label,
  onToggle,
}: {
  flagged: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <PressButton
      type="button"
      aria-pressed={flagged}
      aria-label={label}
      title={label}
      onClick={onToggle}
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-lg hover:bg-muted",
        flagged ? "text-foreground" : "text-input hover:text-foreground"
      )}
    >
      <Flag
        className={cn("spring size-4", flagged && "scale-120 -rotate-12 fill-current")}
        aria-hidden="true"
      />
    </PressButton>
  );
}

export function TrueFalse({
  num,
  label,
  chosen,
  answerKey,
  graded,
  disabled,
  onToggle,
}: {
  num: number;
  label: string;
  chosen: string | number | undefined;
  answerKey: "T" | "F";
  graded: boolean;
  disabled: boolean;
  onToggle: (num: number, label: string, val: "T" | "F") => void;
}) {
  return (
    <div role="group" aria-label={`${num} ${label}`} className="flex gap-1">
      {(["T", "F"] as const).map((opt) => (
        <PressButton
          key={opt}
          type="button"
          disabled={disabled}
          aria-pressed={chosen === opt}
          aria-label={`${num} ${label} ${opt}`}
          onClick={() => onToggle(num, label, opt)}
          className={cn(
            "h-9 min-w-10 flex-1 rounded-lg border text-sm font-bold transition-colors",
            optionClass({
              selected: chosen === opt,
              isKey: answerKey === opt,
              graded,
            })
          )}
        >
          {opt}
        </PressButton>
      ))}
    </div>
  );
}

export function SolutionToggle({
  open,
  onToggle,
  UI,
  className,
  children,
}: {
  open: boolean;
  onToggle: () => void;
  UI: ExamUiStrings;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <PressButton
        type="button"
        press={0.94}
        aria-expanded={open}
        onClick={onToggle}
        className="py-1 text-sm font-semibold underline decoration-1 underline-offset-4 hover:decoration-2"
      >
        {open ? UI.hideSol : UI.showSol}
      </PressButton>
      <AnimatedAccordion open={open}>
        <div className="mt-2 rounded-lg bg-muted p-4 text-[0.9375rem]">
          {children}
        </div>
      </AnimatedAccordion>
    </div>
  );
}

export function StatementSolutions({
  stmts,
  isEn,
}: {
  stmts: { label: string; key: "T" | "F"; expHtml?: string }[];
  isEn: boolean;
}) {
  return (
    <dl className="space-y-2">
      {stmts.map((s) => (
        <div key={s.label} className="flex gap-3">
          <dt className="w-14 shrink-0 font-bold">
            {s.label}{" "}
            {s.key === "T" ? (isEn ? "True" : "ถูก") : isEn ? "False" : "ผิด"}
          </dt>
          <dd className="min-w-0 flex-1">
            <RichContent html={s.expHtml || ""} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function Part2Fields({
  fields,
  answers,
  graded,
  reviewLocked,
  isEn,
  resetCount,
  UI,
  onChange,
}: {
  fields: Part2Field[];
  answers: AnswerMap;
  graded: boolean;
  reviewLocked: boolean;
  isEn: boolean;
  resetCount: number;
  UI: ExamUiStrings;
  onChange: (fieldId: string, val: string) => void;
}) {
  return (
    <div className="space-y-3">
      {fields.map((f) => {
        const ok = checkPart2Field(f, answers[f.id]);
        const marking = graded
          ? ok
            ? "border-ok bg-ok-bg text-ok"
            : "border-err bg-err-bg text-err"
          : "";
        const plainLabel = f.label.replace(/<[^>]+>/g, "");
        return (
          <div key={f.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <RichContent html={f.label} inline className="font-semibold" />
            {f.type === "select" && Array.isArray(f.options) ? (
              <SelectField
                key={`${f.id}-${resetCount}`}
                field={f}
                label={plainLabel}
                disabled={reviewLocked}
                value={String(answers[f.id] ?? "")}
                placeholder={isEn ? "Select" : "เลือก"}
                className={marking}
                onChange={onChange}
              />
            ) : (
              <Input
                type="text"
                aria-label={plainLabel}
                disabled={reviewLocked}
                value={String(answers[f.id] ?? "")}
                onChange={(e) => onChange(f.id, e.target.value)}
                placeholder={f.placeholder || ""}
                className={cn("tnum w-36", marking)}
              />
            )}
            {f.unit && <span>{f.unit}</span>}
            {graded && !ok && (
              <span className="font-semibold text-ok">
                {UI.keyPrefix}{" "}
                <RichContent
                  html={String(f.displayAnswer || f.display || (f.expected ?? ""))}
                  inline
                />
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
