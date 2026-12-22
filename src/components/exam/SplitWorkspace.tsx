"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import type { ExamDetail, Part1Question, Part2Problem } from "@/lib/types";
import {
  formatPts,
  getChoiceLabels,
  getMcqAnswer,
  getPart1AnswerSig,
  getPart1Status,
  getPart2AnswerSig,
  getPart2Status,
  type AnswerMap,
  type GradeSummary,
  type ReviewFilter,
} from "@/lib/grading";
import { scrollToId } from "@/lib/scroll-to";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { RichContent } from "../RichContent";
import { AnimatedAccordion, PopIn, PressButton } from "../MotionPrimitives";
import {
  FlagButton,
  optionClass,
  Part2Fields,
  SolutionToggle,
  StatementSolutions,
  statusTextClass,
  TrueFalse,
} from "./answer-parts";
import { QuestionNavigator } from "./QuestionNavigator";
import { ReviewToolbar } from "./ReviewToolbar";
import type { ExamUiStrings } from "./exam-ui";

interface SplitWorkspaceProps {
  exam: ExamDetail;
  UI: ExamUiStrings;
  isEn: boolean;
  isDecimal: boolean;
  iboTable: Record<number, number>;
  answers: AnswerMap;
  flags: Record<string, boolean>;
  flaggedCount: number;
  graded: boolean;
  reviewLocked: boolean;
  resetCount: number;
  summary: GradeSummary;
  reviewFilter: ReviewFilter;
  onFilterChange: (f: ReviewFilter) => void;
  showExamPane: boolean;
  showSolPane: boolean;
  solLoaded: boolean;
  checkerWidth: number;
  onCheckerWidthChange: (width: number) => void;
  onToggleMcq: (num: number, val: string | number) => void;
  onToggleMtf: (num: number, label: string, val: "T" | "F") => void;
  onChangePart2: (fieldId: string, val: string) => void;
  onToggleFlag: (key: string) => void;
  onGrade: () => void;
  onUnlockEdit: () => void;
  onRetryMissed: () => void;
  onOpenResetDialog: () => void;
}

function matchesReviewFilter(
  status: string,
  flagged: boolean,
  filter: ReviewFilter
): boolean {
  if (filter === "all") return true;
  if (filter === "flagged") return flagged;
  return status === filter;
}

interface OmrPart1RowProps {
  exam: ExamDetail;
  q: Part1Question;
  answers: AnswerMap;
  answerSig: string;
  flagKey: string;
  flagged: boolean;
  graded: boolean;
  reviewLocked: boolean;
  isEn: boolean;
  isDecimal: boolean;
  isWideMtfGrid: boolean;
  solOpen: boolean;
  UI: ExamUiStrings;
  onToggleFlag: (key: string) => void;
  onToggleSol: (key: string) => void;
  onToggleMcq: (num: number, val: string | number) => void;
  onToggleMtf: (num: number, label: string, val: "T" | "F") => void;
}

const OmrMtfRow = React.memo(
  function OmrMtfRow({
    exam,
    q,
    answers,
    flagKey,
    flagged,
    graded,
    reviewLocked,
    isEn,
    isDecimal,
    isWideMtfGrid,
    solOpen,
    UI,
    onToggleFlag,
    onToggleSol,
    onToggleMtf,
  }: Omit<OmrPart1RowProps, "onToggleMcq">) {
    const stmts = q.stmts || [];
    const res = getPart1Status(exam, q, answers);
    const hasExp = stmts.some((s) => Boolean(s.expHtml));

    return (
      <div id={`omr-q-${q.num}`} className="cv-omr-row scroll-mt-2 py-3">
        <div className="flex items-start gap-2">
          <div className="w-10 shrink-0">
            <span className="display tnum block text-xl leading-9">{q.num}</span>
            <div className="-ml-2.5">
              <FlagButton
                flagged={flagged}
                label={`${UI.flagLabel} ${q.num}`}
                onToggle={() => onToggleFlag(flagKey)}
              />
            </div>
          </div>
          <div
            className={cn(
              "grid min-w-0 flex-1 gap-x-4 gap-y-1.5",
              isWideMtfGrid ? "grid-cols-2" : "grid-cols-1"
            )}
          >
            {stmts.map((s) => (
              <div key={s.label} className="flex items-center gap-2">
                <span className="w-4 shrink-0 text-sm font-bold">{s.label}</span>
                <div className="flex-1">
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
              </div>
            ))}
          </div>
        </div>

        {graded && (
          <div className="mt-1 pl-12">
            <span className={cn("tnum text-sm font-bold", statusTextClass(res.status))}>
              {UI.correctLabel} {res.correctCount}/{stmts.length} {UI.score}{" "}
              {formatPts(res.earned, isDecimal)}/{formatPts(res.max, isDecimal)}
            </span>
            {hasExp && (
              <SolutionToggle open={solOpen} onToggle={() => onToggleSol(flagKey)} UI={UI}>
                <StatementSolutions stmts={stmts} isEn={isEn} />
              </SolutionToggle>
            )}
          </div>
        )}
      </div>
    );
  },
  (prev, next) =>
    prev.answerSig === next.answerSig &&
    prev.flagged === next.flagged &&
    prev.graded === next.graded &&
    prev.reviewLocked === next.reviewLocked &&
    prev.solOpen === next.solOpen &&
    prev.isWideMtfGrid === next.isWideMtfGrid &&
    prev.q === next.q &&
    prev.UI === next.UI
);

const OmrMcqRow = React.memo(
  function OmrMcqRow({
    exam,
    q,
    answers,
    flagKey,
    flagged,
    graded,
    reviewLocked,
    solOpen,
    UI,
    onToggleFlag,
    onToggleSol,
    onToggleMcq,
  }: Omit<OmrPart1RowProps, "onToggleMtf" | "isWideMtfGrid" | "isEn" | "isDecimal">) {
    const labels = getChoiceLabels(exam, q);
    const picked = getMcqAnswer(answers, q.num);

    return (
      <div id={`omr-q-${q.num}`} className="cv-omr-row scroll-mt-2 py-1.5">
        <div className="flex items-center gap-1">
          <span className="display tnum w-11 shrink-0 text-xl leading-none">{q.num}</span>
          <div role="group" aria-label={`${q.num}`} className="flex min-w-0 flex-1 gap-1">
            {labels.map((val) => (
              <PressButton
                key={String(val)}
                type="button"
                disabled={reviewLocked}
                aria-pressed={String(picked) === String(val)}
                aria-label={`${q.num} ${val}`}
                onClick={() => onToggleMcq(q.num, val)}
                className={cn(
                  "h-10 min-w-0 flex-1 rounded-lg border text-sm font-bold transition-colors",
                  optionClass({
                    selected: String(picked) === String(val),
                    isKey: String(val) === String(q.answer),
                    graded,
                  })
                )}
              >
                {val}
              </PressButton>
            ))}
          </div>
          <FlagButton
            flagged={flagged}
            label={`${UI.flagLabel} ${q.num}`}
            onToggle={() => onToggleFlag(flagKey)}
          />
        </div>

        {graded && q.solutionHtml && (
          <SolutionToggle
            open={solOpen}
            onToggle={() => onToggleSol(flagKey)}
            UI={UI}
            className="pl-12"
          >
            <RichContent html={q.solutionHtml} />
          </SolutionToggle>
        )}
      </div>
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

interface OmrPart2RowProps {
  p: Part2Problem;
  answers: AnswerMap;
  answerSig: string;
  flagKey: string;
  flagged: boolean;
  graded: boolean;
  reviewLocked: boolean;
  isEn: boolean;
  resetCount: number;
  solOpen: boolean;
  UI: ExamUiStrings;
  onToggleFlag: (key: string) => void;
  onToggleSol: (key: string) => void;
  onChangePart2: (fieldId: string, val: string) => void;
}

const OmrPart2Row = React.memo(
  function OmrPart2Row({
    p,
    answers,
    flagKey,
    flagged,
    graded,
    reviewLocked,
    isEn,
    resetCount,
    solOpen,
    UI,
    onToggleFlag,
    onToggleSol,
    onChangePart2,
  }: OmrPart2RowProps) {
    const res = getPart2Status(p, answers);

    return (
      <div id={`omr-p2-${p.id}`} className="cv-omr-row scroll-mt-2 py-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="font-bold">{p.title}</span>
          <div className="flex shrink-0 items-center gap-1">
            <span
              className={cn(
                "tnum text-sm",
                graded ? cn("font-bold", statusTextClass(res.status)) : "text-muted-foreground"
              )}
            >
              {graded ? `${res.earned}/${p.totalPts}` : `${p.totalPts} ${UI.ptsUnit}`}
            </span>
            <FlagButton
              flagged={flagged}
              label={`${UI.flagLabel} ${p.title}`}
              onToggle={() => onToggleFlag(flagKey)}
            />
          </div>
        </div>

        <Part2Fields
          fields={p.fields}
          answers={answers}
          graded={graded}
          reviewLocked={reviewLocked}
          isEn={isEn}
          resetCount={resetCount}
          UI={UI}
          onChange={onChangePart2}
        />

        {graded && p.solutionHtml && (
          <SolutionToggle
            open={solOpen}
            onToggle={() => onToggleSol(flagKey)}
            UI={UI}
            className="mt-2"
          >
            <RichContent html={p.solutionHtml} />
          </SolutionToggle>
        )}
      </div>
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

export function SplitWorkspace({
  exam,
  UI,
  isEn,
  isDecimal,
  iboTable,
  answers,
  flags,
  flaggedCount,
  graded,
  reviewLocked,
  resetCount,
  summary,
  reviewFilter,
  onFilterChange,
  showExamPane,
  showSolPane,
  solLoaded,
  checkerWidth,
  onCheckerWidthChange,
  onToggleMcq,
  onToggleMtf,
  onChangePart2,
  onToggleFlag,
  onGrade,
  onUnlockEdit,
  onRetryMissed,
  onOpenResetDialog,
}: SplitWorkspaceProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [jumpOpen, setJumpOpen] = useState(false);
  const [openOmrSols, setOpenOmrSols] = useState<Record<string, boolean>>({});
  const [phoneTab, setPhoneTab] = useState<"exam" | "sol" | "omr">("omr");
  const [viewportWidth, setViewportWidth] = useState<number>(() => window.innerWidth);

  useEffect(() => {
    const syncWidth = () => setViewportWidth(window.innerWidth);
    window.addEventListener("resize", syncWidth);
    return () => window.removeEventListener("resize", syncWidth);
  }, []);

  const isMdUp = viewportWidth >= 768;
  // Guarantee at least 360px for the PDF viewer pane so Chromium's PDF plugin never overflows
  const maxAllowedWidth = Math.max(
    300,
    Math.min(Math.round(viewportWidth * 0.56), viewportWidth - 360)
  );
  const effectiveCheckerWidth = Math.min(
    Math.max(checkerWidth, 300),
    maxAllowedWidth
  );

  useEffect(() => {
    if (!isDragging) return;
    const onPointerMove = (e: PointerEvent) => {
      const maxW = Math.max(
        300,
        Math.min(Math.round(window.innerWidth * 0.56), window.innerWidth - 360)
      );
      const w = Math.min(Math.max(window.innerWidth - e.clientX, 300), maxW);
      onCheckerWidthChange(Math.round(w));
    };
    const onPointerEnd = () => {
      setIsDragging(false);
      document.body.style.userSelect = "";
    };
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerEnd);
    window.addEventListener("pointercancel", onPointerEnd);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerEnd);
      window.removeEventListener("pointercancel", onPointerEnd);
    };
  }, [isDragging, onCheckerWidthChange]);

  const toggleOmrSol = useCallback((key: string) => {
    setOpenOmrSols((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  }, []);

  const scrollToOmrId = useCallback((id: string) => {
    setJumpOpen(false);
    requestAnimationFrame(() => scrollToId(id));
  }, []);

  const jumpToPart1 = useCallback(
    (_: number, num: string) => scrollToOmrId(`omr-q-${num}`),
    [scrollToOmrId]
  );
  const jumpToPart2 = useCallback(
    (_: number, id: string) => scrollToOmrId(`omr-p2-${id}`),
    [scrollToOmrId]
  );

  const filteredPart1 = useMemo(() => {
    if (reviewFilter === "all") return exam.questions;
    return exam.questions.filter((q) => {
      if (reviewFilter === "flagged") return Boolean(flags[`p1_${q.num}`]);
      const st = getPart1Status(exam, q, answers);
      return matchesReviewFilter(st.status, Boolean(flags[`p1_${q.num}`]), reviewFilter);
    });
  }, [exam, answers, flags, reviewFilter]);

  const filteredPart2 = useMemo(() => {
    if (exam.mode !== "mixed") return [];
    if (reviewFilter === "all") return exam.part2;
    return exam.part2.filter((p) => {
      if (reviewFilter === "flagged") return Boolean(flags[`p2_${p.id}`]);
      const st = getPart2Status(p, answers);
      return matchesReviewFilter(st.status, Boolean(flags[`p2_${p.id}`]), reviewFilter);
    });
  }, [exam.mode, exam.part2, answers, flags, reviewFilter]);

  const isWideMtfGrid = effectiveCheckerWidth >= 380;
  const mountExamIframe = isMdUp ? showExamPane : phoneTab === "exam";
  const mountSolIframe = isMdUp ? showSolPane && solLoaded : phoneTab === "sol";

  return (
    <div className="flex h-[calc(100vh-56px)] w-full flex-col overflow-hidden md:flex-row">
      {/* Pointer shield prevents iframes from stealing drag events while resizing */}
      {isDragging && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-50 cursor-col-resize"
        />
      )}

      {/* Phones show one pane at a time */}
      <div
        role="group"
        aria-label={isEn ? "Choose view" : "เลือกหน้าที่จะดู"}
        className="flex shrink-0 items-center gap-5 border-b border-border px-4 md:hidden"
      >
        {(
          [
            ["omr", UI.splitCheckerHead, true],
            ["exam", UI.examPdf, Boolean(exam.examPdfUrl)],
            ["sol", UI.solPdf, Boolean(exam.solutionsPdfUrl)],
          ] as const
        ).map(
          ([tab, label, available]) =>
            available && (
              <PressButton
                key={tab}
                type="button"
                aria-pressed={phoneTab === tab}
                onClick={() => setPhoneTab(tab)}
                className={cn(
                  "border-b-2 py-2.5 text-sm",
                  phoneTab === tab
                    ? "border-foreground font-bold"
                    : "border-transparent text-muted-foreground"
                )}
              >
                {label}
              </PressButton>
            )
        )}
        {phoneTab !== "omr" && (
          <a
            href={phoneTab === "exam" ? exam.examPdfUrl : exam.solutionsPdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto text-sm underline underline-offset-4"
          >
            {UI.newTab}
          </a>
        )}
      </div>

      {exam.examPdfUrl && (
        <section
          aria-label={UI.examPdf}
          className={cn(
            "min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-muted",
            phoneTab === "exam" ? "flex" : "hidden",
            showExamPane ? "md:flex" : "md:hidden"
          )}
        >
          {mountExamIframe && (
            <iframe
              src={`${exam.examPdfUrl}#navpanes=0&view=FitH`}
              className={cn("h-full w-full flex-1 border-0", isDragging && "pointer-events-none")}
              title="Exam PDF"
            />
          )}
        </section>
      )}

      {exam.solutionsPdfUrl && (
        <section
          aria-label={UI.solPdf}
          className={cn(
            "min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-muted",
            phoneTab === "sol" ? "flex" : "hidden",
            showSolPane ? "md:flex" : "md:hidden"
          )}
        >
          {mountSolIframe && (
            <iframe
              src={`${exam.solutionsPdfUrl}#navpanes=0&view=FitH`}
              className={cn("h-full w-full flex-1 border-0", isDragging && "pointer-events-none")}
              title="Solutions PDF"
            />
          )}
        </section>
      )}

      {/* Accessible Drag Resizer (md+) */}
      <div
        role="separator"
        tabIndex={0}
        aria-orientation="vertical"
        aria-label={isEn ? "Resize answer sheet panel" : "ปรับความกว้างกระดาษคำตอบ"}
        aria-valuenow={effectiveCheckerWidth}
        aria-valuemin={300}
        aria-valuemax={maxAllowedWidth}
        onPointerDown={(e) => {
          e.preventDefault();
          setIsDragging(true);
          document.body.style.userSelect = "none";
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") {
            e.preventDefault();
            onCheckerWidthChange(Math.min(effectiveCheckerWidth + 28, maxAllowedWidth));
          } else if (e.key === "ArrowRight") {
            e.preventDefault();
            onCheckerWidthChange(Math.max(effectiveCheckerWidth - 28, 300));
          }
        }}
        className="group hidden w-3 shrink-0 cursor-col-resize touch-none items-center justify-center border-l border-border hover:bg-muted md:flex"
      >
        <span
          aria-hidden="true"
          className="h-10 w-1 bg-input group-hover:bg-foreground group-focus-visible:bg-foreground"
        />
      </div>

      {/* OMR Answer Sheet Pane */}
      <aside
        style={{ "--checker-w": `${effectiveCheckerWidth}px` } as React.CSSProperties}
        className={cn(
          "relative z-10 min-h-0 flex-1 flex-col bg-background md:w-[var(--checker-w)] md:flex-none md:shrink-0",
          phoneTab === "omr" ? "flex" : "hidden md:flex"
        )}
      >
        <div className="shrink-0 border-b-2 border-foreground px-4 pb-3 pt-4">
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <div className="tnum text-sm text-muted-foreground">
                {graded ? UI.scoreLabel : UI.answered}
              </div>
              <div className="display tnum text-4xl leading-none" role="status">
                <PopIn
                  key={graded ? "score" : "progress"}
                  {...(!graded && { initial: false })}
                  className="inline-block origin-bottom-left"
                >
                  {graded ? formatPts(summary.earnedTotal, isDecimal) : summary.doneItems}
                  <span className="text-2xl text-muted-foreground">
                    /{graded ? formatPts(summary.maxTotal, isDecimal) : summary.totalItems}
                  </span>
                </PopIn>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Button type="button" variant="ghost" size="sm" onClick={onOpenResetDialog}>
                {UI.reset}
              </Button>
              {!graded && (
                <Button type="button" onClick={onGrade}>
                  {UI.check}
                </Button>
              )}
            </div>
          </div>

          {exam.mode === "mtf" && (
            <p className="tnum mt-2 flex flex-wrap gap-x-4 text-sm text-muted-foreground">
              {[4, 3, 2, 1].map((n) => (
                <span key={n}>
                  {isEn ? `${n} right:` : `ถูก ${n} ได้`}{" "}
                  {formatPts(iboTable[n] ?? 0, isDecimal)}
                </span>
              ))}
            </p>
          )}

          <ReviewToolbar
            graded={graded}
            summary={summary}
            flaggedCount={flaggedCount}
            isDecimal={isDecimal}
            isMixed={exam.mode === "mixed"}
            isEn={isEn}
            reviewFilter={reviewFilter}
            onFilterChange={onFilterChange}
            onUnlockEdit={onUnlockEdit}
            onRetryMissed={onRetryMissed}
            compact
            UI={UI}
          />

          <PressButton
            type="button"
            press={0.94}
            aria-expanded={jumpOpen}
            onClick={() => setJumpOpen((v) => !v)}
            className="mt-2 py-1 text-sm font-semibold underline decoration-1 underline-offset-4 hover:decoration-2"
          >
            {jumpOpen ? UI.hideJumpGrid : UI.jumpGrid}
          </PressButton>
          <AnimatedAccordion open={jumpOpen}>
            <div className="max-h-[38vh] overflow-y-auto p-1 pt-2">
              <QuestionNavigator
                exam={exam}
                answers={answers}
                flags={flags}
                graded={graded}
                isEn={isEn}
                UI={UI}
                variant="compact"
                doneItems={summary.doneItems}
                totalItems={summary.totalItems}
                flaggedCount={flaggedCount}
                onJumpPart1={jumpToPart1}
                onJumpPart2={jumpToPart2}
              />
            </div>
          </AnimatedAccordion>
        </div>

        {/* Scrollable OMR Rows */}
        <div
          className="flex-1 divide-y divide-border overflow-y-auto px-4 pb-8"
        >
          {filteredPart1.length === 0 && filteredPart2.length === 0 ? (
            <div className="py-12 text-center">
              <p className="mb-3 text-sm text-muted-foreground">{UI.emptyFilter}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onFilterChange("all")}
              >
                {UI.showAllQuestions}
              </Button>
            </div>
          ) : (
            <>
              {exam.mode === "mtf"
                ? filteredPart1.map((q) => {
                    const flagKey = `p1_${q.num}`;
                    return (
                      <OmrMtfRow
                        key={q.id}
                        exam={exam}
                        q={q}
                        answers={answers}
                        answerSig={getPart1AnswerSig(exam, q, answers)}
                        flagKey={flagKey}
                        flagged={Boolean(flags[flagKey])}
                        graded={graded}
                        reviewLocked={reviewLocked}
                        isEn={isEn}
                        isDecimal={isDecimal}
                        isWideMtfGrid={isWideMtfGrid}
                        solOpen={Boolean(openOmrSols[flagKey])}
                        UI={UI}
                        onToggleFlag={onToggleFlag}
                        onToggleSol={toggleOmrSol}
                        onToggleMtf={onToggleMtf}
                      />
                    );
                  })
                : filteredPart1.map((q) => {
                    const flagKey = `p1_${q.num}`;
                    return (
                      <OmrMcqRow
                        key={q.id}
                        exam={exam}
                        q={q}
                        answers={answers}
                        answerSig={getPart1AnswerSig(exam, q, answers)}
                        flagKey={flagKey}
                        flagged={Boolean(flags[flagKey])}
                        graded={graded}
                        reviewLocked={reviewLocked}
                        solOpen={Boolean(openOmrSols[flagKey])}
                        UI={UI}
                        onToggleFlag={onToggleFlag}
                        onToggleSol={toggleOmrSol}
                        onToggleMcq={onToggleMcq}
                      />
                    );
                  })}

              {exam.mode === "mixed" &&
                filteredPart2.map((p) => {
                  const flagKey = `p2_${p.id}`;
                  return (
                    <OmrPart2Row
                      key={p.id}
                      p={p}
                      answers={answers}
                      answerSig={getPart2AnswerSig(p, answers)}
                      flagKey={flagKey}
                      flagged={Boolean(flags[flagKey])}
                      graded={graded}
                      reviewLocked={reviewLocked}
                      isEn={isEn}
                      resetCount={resetCount}
                      solOpen={Boolean(openOmrSols[flagKey])}
                      UI={UI}
                      onToggleFlag={onToggleFlag}
                      onToggleSol={toggleOmrSol}
                      onChangePart2={onChangePart2}
                    />
                  );
                })}
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
