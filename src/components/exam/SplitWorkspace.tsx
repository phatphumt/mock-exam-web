"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  Check,
  Columns2,
  ExternalLink,
  Eye,
  EyeOff,
  Flag,
  Grid2x2,
  RotateCcw,
} from "lucide-react";
import type { ExamDetail } from "@/lib/types";
import {
  checkPart2Field,
  formatPts,
  getChoiceLabels,
  getMcqAnswer,
  getPart1Status,
  getPart2Status,
  type AnswerMap,
  type GradeSummary,
  type ReviewFilter,
} from "@/lib/grading";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RichContent } from "../RichContent";
import { AnimatedAccordion, AnimatedNumber, SPRING_SNAPPY } from "../MotionPrimitives";
import { QuestionNavigator } from "./QuestionNavigator";
import { ReviewToolbar } from "./ReviewToolbar";
import { formatSelectOption, type ExamUiStrings } from "./exam-ui";

const WIDTH_PRESETS = [340, 420, 520] as const;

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
  gradeCount: number;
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
  onHideResults: () => void;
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
  gradeCount,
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
  onHideResults,
  onOpenResetDialog,
}: SplitWorkspaceProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [jumpOpen, setJumpOpen] = useState(false);
  const [openOmrSols, setOpenOmrSols] = useState<Record<string, boolean>>({});
  const [phoneTab, setPhoneTab] = useState<"exam" | "sol" | "omr">("omr");
  const [viewportWidth, setViewportWidth] = useState<number>(1280);
  const omrScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const syncWidth = () => setViewportWidth(window.innerWidth);
    syncWidth();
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

  const cyclePresetWidth = () => {
    const availablePresets = WIDTH_PRESETS.filter((p) => p <= maxAllowedWidth);
    const list = availablePresets.length > 0 ? availablePresets : [maxAllowedWidth];
    const idx = list.findIndex((p) => Math.abs(p - effectiveCheckerWidth) < 28);
    const next = list[(idx + 1) % list.length];
    onCheckerWidthChange(next);
  };

  const scrollToOmrId = (id: string) => {
    setJumpOpen(false);
    requestAnimationFrame(() => {
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  };

  const filteredPart1 = useMemo(() => {
    return exam.questions.filter((q) => {
      const st = getPart1Status(exam, q, answers);
      return matchesReviewFilter(
        st.status,
        Boolean(flags[`p1_${q.num}`]),
        reviewFilter
      );
    });
  }, [exam, answers, flags, reviewFilter]);

  const filteredPart2 = useMemo(() => {
    if (exam.mode !== "mixed") return [];
    return exam.part2.filter((p) => {
      const st = getPart2Status(p, answers);
      return matchesReviewFilter(
        st.status,
        Boolean(flags[`p2_${p.id}`]),
        reviewFilter
      );
    });
  }, [exam, answers, flags, reviewFilter]);

  const isWideMtfGrid = effectiveCheckerWidth >= 430;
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

      {/* Phone (< md) Segmented Pane Switcher */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-card px-3 py-2 md:hidden">
        <Tabs
          value={phoneTab}
          onValueChange={(v) => setPhoneTab(v as "exam" | "sol" | "omr")}
          className="flex-1"
        >
          <TabsList className="grid h-8 w-full grid-cols-3 bg-secondary p-0.5">
            {exam.examPdfUrl && (
              <TabsTrigger value="exam" className="h-7 text-xs">
                {UI.examPdf}
              </TabsTrigger>
            )}
            {exam.solutionsPdfUrl && (
              <TabsTrigger value="sol" className="h-7 text-xs">
                {UI.solPdf}
              </TabsTrigger>
            )}
            <TabsTrigger value="omr" className="h-7 text-xs">
              {UI.splitCheckerHead}
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {(phoneTab === "exam" && exam.examPdfUrl) ||
        (phoneTab === "sol" && exam.solutionsPdfUrl) ? (
          <Button variant="outline" size="sm" asChild className="h-8 gap-1 px-2 text-xs">
            <a
              href={phoneTab === "exam" ? exam.examPdfUrl : exam.solutionsPdfUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{UI.newTab}</span>
            </a>
          </Button>
        ) : null}
      </div>

      {/* Exam PDF Pane */}
      {exam.examPdfUrl && (
        <section
          className={cn(
            "min-h-0 min-w-0 flex-1 flex-col overflow-hidden border-border bg-[#525659] md:border-r",
            phoneTab === "exam" ? "flex" : "hidden",
            showExamPane ? "md:flex" : "md:hidden"
          )}
        >
          <div className="hidden h-10 items-center justify-between border-b border-border bg-muted/70 px-4 text-xs font-medium text-muted-foreground md:flex">
            <span>{UI.splitExamHead}</span>
            <Button variant="link" size="sm" asChild className="h-auto gap-1.5 p-0 text-xs">
              <a
                href={exam.examPdfUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span>{UI.newTab}</span>
                <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              </a>
            </Button>
          </div>
          {mountExamIframe && (
            <iframe
              src={`${exam.examPdfUrl}#navpanes=0&view=FitH`}
              className={cn(
                "h-full w-full flex-1 border-0",
                isDragging && "pointer-events-none"
              )}
              title="Exam PDF"
            />
          )}
        </section>
      )}

      {/* Solutions PDF Pane */}
      {exam.solutionsPdfUrl && (
        <section
          className={cn(
            "min-h-0 min-w-0 flex-1 flex-col overflow-hidden border-border bg-[#525659] md:border-r",
            phoneTab === "sol" ? "flex" : "hidden",
            showSolPane ? "md:flex" : "md:hidden"
          )}
        >
          <div className="hidden h-10 items-center justify-between border-b border-border bg-muted/70 px-4 text-xs font-medium text-muted-foreground md:flex">
            <span>{UI.splitSolHead}</span>
            <Button variant="link" size="sm" asChild className="h-auto gap-1.5 p-0 text-xs">
              <a
                href={exam.solutionsPdfUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span>{UI.newTab}</span>
                <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              </a>
            </Button>
          </div>
          {mountSolIframe && (
            <iframe
              src={`${exam.solutionsPdfUrl}#navpanes=0&view=FitH`}
              className={cn(
                "h-full w-full flex-1 border-0",
                isDragging && "pointer-events-none"
              )}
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
        className="group hidden w-2.5 shrink-0 cursor-col-resize touch-none items-center justify-center bg-muted/60 transition-colors hover:bg-primary/10 focus-visible:bg-primary/15 focus-visible:outline-none md:flex"
      >
        <span
          aria-hidden="true"
          className="h-10 w-1 rounded-full bg-border transition-colors group-hover:bg-primary group-focus-visible:bg-primary"
        />
      </div>

      {/* OMR Answer Sheet Pane */}
      <aside
        style={{ "--checker-w": `${effectiveCheckerWidth}px` } as React.CSSProperties}
        className={cn(
          "relative z-10 min-h-0 flex-1 flex-col bg-card md:w-[var(--checker-w)] md:flex-none md:shrink-0",
          phoneTab === "omr" ? "flex" : "hidden md:flex"
        )}
      >
        {/* Pane Header */}
        <div className="flex h-10 shrink-0 items-center justify-between border-b border-border bg-muted/40 px-4 text-xs font-medium text-muted-foreground">
          <div className="flex items-center gap-2">
            <span className="text-foreground">{UI.splitCheckerHead}</span>
            <span className="font-mono-tabular text-muted-foreground">
              {summary.doneItems}/{summary.totalItems}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant={jumpOpen ? "secondary" : "ghost"}
              size="sm"
              aria-expanded={jumpOpen}
              onClick={() => setJumpOpen((v) => !v)}
              className="h-7 gap-1 px-2 text-xs"
            >
              <Grid2x2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span className="hidden sm:inline">{UI.jumpGrid}</span>
              {flaggedCount > 0 && (
                <span className="font-mono-tabular text-[var(--flag)]">
                  · {flaggedCount}
                </span>
              )}
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={cyclePresetWidth}
              aria-label={isEn ? "Cycle panel width" : "สลับความกว้างกระดาษคำตอบ"}
              title={isEn ? "Cycle width" : "สลับความกว้าง"}
              className="hidden h-7 w-7 text-muted-foreground hover:text-foreground md:inline-flex"
            >
              <Columns2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            </Button>
          </div>
        </div>

        {/* Collapsible Split Jump Grid */}
        <AnimatedAccordion open={jumpOpen}>
          <div className="max-h-[42vh] overflow-y-auto border-b border-border bg-muted/30 p-3.5">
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
              onJumpPart1={(_, num) => scrollToOmrId(`omr-q-${num}`)}
              onJumpPart2={(id) => scrollToOmrId(`omr-p2-${id}`)}
            />
          </div>
        </AnimatedAccordion>

        {/* Score Summary & Review Toolbar */}
        <div className="shrink-0 border-b border-border bg-card px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs text-muted-foreground">
                {graded
                  ? exam.mode === "mtf"
                    ? `${UI.correctLabel} ${summary.correctStmtsTotal} / ${summary.totalStmts}`
                    : `${UI.correctLabel} ${summary.fullQCount} / ${exam.questions.length}`
                  : summary.doneItems === summary.totalItems
                    ? UI.omrReady
                    : UI.omrInProgress}
              </div>
              <div className="font-mono-tabular text-lg font-semibold text-foreground">
                {graded ? (
                  <>
                    <AnimatedNumber
                      key={gradeCount}
                      value={summary.earnedTotal}
                      isDecimal={isDecimal}
                    />{" "}
                    / {formatPts(summary.maxTotal, isDecimal)}
                  </>
                ) : (
                  `-- / ${formatPts(summary.maxTotal, isDecimal)}`
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <motion.div whileTap={{ scale: 0.92 }} transition={SPRING_SNAPPY}>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={onOpenResetDialog}
                  aria-label={UI.reset}
                  title={UI.reset}
                  className="h-9 w-9 text-muted-foreground hover:text-foreground"
                >
                  <RotateCcw className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                </Button>
              </motion.div>

              {!graded && (
                <motion.div whileTap={{ scale: 0.96 }} transition={SPRING_SNAPPY}>
                  <Button
                    type="button"
                    size="sm"
                    onClick={onGrade}
                    className="h-9 gap-1.5 px-3.5 text-xs"
                  >
                    <Check className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                    <span>{UI.check}</span>
                  </Button>
                </motion.div>
              )}
            </div>
          </div>

          {exam.mode === "mtf" && (
            <div className="font-mono-tabular mt-1.5 text-[11px] text-muted-foreground">
              {isEn ? "IBO" : "เกณฑ์ IBO"}: 4/4=
              {formatPts(iboTable[4] ?? 10, isDecimal)} · 3/4=
              {formatPts(iboTable[3] ?? 6, isDecimal)} · 2/4=
              {formatPts(iboTable[2] ?? 2, isDecimal)} · 0-1/4=
              {formatPts(iboTable[0] ?? 0, isDecimal)}
            </div>
          )}

          <ReviewToolbar
            graded={graded}
            reviewLocked={reviewLocked}
            summary={summary}
            flaggedCount={flaggedCount}
            isDecimal={isDecimal}
            isMixed={exam.mode === "mixed"}
            isEn={isEn}
            reviewFilter={reviewFilter}
            onFilterChange={onFilterChange}
            onUnlockEdit={onUnlockEdit}
            onRetryMissed={onRetryMissed}
            onHideResults={onHideResults}
            compact
            UI={UI}
          />
        </div>

        {/* Scrollable OMR Rows */}
        <div
          ref={omrScrollRef}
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
                    const stmts = q.stmts || [];
                    const flagKey = `p1_${q.num}`;
                    const flagged = Boolean(flags[flagKey]);
                    const res = getPart1Status(exam, q, answers);
                    const solOpen = Boolean(openOmrSols[flagKey]);
                    const hasExp = stmts.some((s) => Boolean(s.expHtml));

                    return (
                      <div
                        key={q.id}
                        id={`omr-q-${q.num}`}
                        className="scroll-mt-2 py-3.5"
                      >
                        <div className="mb-2.5 flex items-center justify-between text-xs">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono-tabular font-semibold text-foreground">
                              {String(q.num).padStart(2, "0")}
                            </span>
                            <button
                              type="button"
                              aria-pressed={flagged}
                              aria-label={`${UI.flagLabel} ${q.num}`}
                              onClick={() => onToggleFlag(flagKey)}
                              className={cn(
                                "inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border transition-colors",
                                flagged
                                  ? "border-[var(--flag-border)] bg-[var(--flag-bg)] text-[var(--flag)]"
                                  : "border-transparent text-muted-foreground hover:border-border hover:bg-muted/50 hover:text-foreground"
                              )}
                            >
                              <Flag
                                className={cn("h-3.5 w-3.5", flagged && "fill-current")}
                                strokeWidth={1.5}
                                aria-hidden="true"
                              />
                            </button>
                          </div>

                          <span
                            className={cn(
                              "font-mono-tabular font-medium",
                              !graded
                                ? "text-muted-foreground"
                                : res.status === "correct"
                                  ? "text-[var(--ok)]"
                                  : res.status === "partial"
                                    ? "text-[var(--warn)]"
                                    : "text-[var(--err)]"
                            )}
                          >
                            {graded
                              ? `+${formatPts(res.earned, isDecimal)} (${res.correctCount}/${stmts.length})`
                              : `${formatPts(res.max, isDecimal)} ${UI.ptsUnit}`}
                          </span>
                        </div>

                        <div
                          className={cn(
                            "grid gap-2",
                            isWideMtfGrid ? "grid-cols-4" : "grid-cols-2"
                          )}
                        >
                          {stmts.map((s) => {
                            const chosen = answers[`${q.num}_${s.label}`];
                            const isOk = chosen === s.key;
                            return (
                              <div
                                key={s.label}
                                className={cn(
                                  "rounded-lg border p-1.5 text-center",
                                  !graded
                                    ? "border-border bg-muted/40"
                                    : isOk
                                      ? "border-[var(--ok-border)] bg-[var(--ok-bg)]"
                                      : "border-[var(--err-border)] bg-[var(--err-bg)]"
                                )}
                              >
                                <div className="font-mono-tabular mb-1 text-[11px] font-medium text-muted-foreground">
                                  {s.label}
                                </div>
                                <div className="flex gap-1">
                                  {(["T", "F"] as const).map((opt) => (
                                    <button
                                      key={opt}
                                      type="button"
                                      disabled={reviewLocked}
                                      aria-pressed={chosen === opt}
                                      aria-label={`Q${q.num} ${s.label} ${opt}`}
                                      onClick={() => onToggleMtf(q.num, s.label, opt)}
                                      className={cn(
                                        "font-mono-tabular h-8 flex-1 cursor-pointer rounded border text-xs font-medium transition-colors duration-150 disabled:cursor-default disabled:opacity-100",
                                        chosen === opt
                                          ? "border-primary bg-primary text-primary-foreground"
                                          : "border-border bg-card text-foreground hover:border-primary/60"
                                      )}
                                    >
                                      {opt}
                                    </button>
                                  ))}
                                </div>
                                {graded && (
                                  <div
                                    className={cn(
                                      "font-mono-tabular mt-1 text-[11px] font-medium",
                                      isOk ? "text-[var(--ok)]" : "text-[var(--err)]"
                                    )}
                                  >
                                    {isOk
                                      ? isEn
                                        ? "OK"
                                        : "ถูก"
                                      : `${UI.keyPrefix}: ${s.key}`}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        {graded && hasExp && (
                          <div className="mt-2">
                            <button
                              type="button"
                              onClick={() =>
                                setOpenOmrSols((prev) => ({
                                  ...prev,
                                  [flagKey]: !prev[flagKey],
                                }))
                              }
                              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                            >
                              {solOpen ? (
                                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : (
                                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              <span>{solOpen ? UI.hideSol : UI.showSol}</span>
                            </button>
                            <AnimatedAccordion open={solOpen}>
                              <div className="mt-2 space-y-1.5 rounded-lg border border-border bg-muted/40 p-3 text-xs">
                                {stmts.map((s) => (
                                  <div key={s.label} className="flex gap-2">
                                    <span className="font-mono-tabular shrink-0 font-semibold text-foreground">
                                      {s.label} ({s.key}):
                                    </span>
                                    <RichContent
                                      html={s.expHtml || ""}
                                      className="min-w-0 flex-1 text-muted-foreground"
                                    />
                                  </div>
                                ))}
                              </div>
                            </AnimatedAccordion>
                          </div>
                        )}
                      </div>
                    );
                  })
                : filteredPart1.map((q) => {
                    const labels = getChoiceLabels(exam, q);
                    const picked = getMcqAnswer(answers, q.num);
                    const flagKey = `p1_${q.num}`;
                    const flagged = Boolean(flags[flagKey]);
                    const res = getPart1Status(exam, q, answers);
                    const solOpen = Boolean(openOmrSols[flagKey]);

                    return (
                      <div
                        key={q.id}
                        id={`omr-q-${q.num}`}
                        className="scroll-mt-2 py-3.5"
                      >
                        <div className="mb-2 flex items-center justify-between text-xs">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono-tabular font-semibold text-foreground">
                              {String(q.num).padStart(2, "0")}
                            </span>
                            <button
                              type="button"
                              aria-pressed={flagged}
                              aria-label={`${UI.flagLabel} ${q.num}`}
                              onClick={() => onToggleFlag(flagKey)}
                              className={cn(
                                "inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border transition-colors",
                                flagged
                                  ? "border-[var(--flag-border)] bg-[var(--flag-bg)] text-[var(--flag)]"
                                  : "border-transparent text-muted-foreground hover:border-border hover:bg-muted/50 hover:text-foreground"
                              )}
                            >
                              <Flag
                                className={cn("h-3.5 w-3.5", flagged && "fill-current")}
                                strokeWidth={1.5}
                                aria-hidden="true"
                              />
                            </button>
                          </div>

                          <span
                            className={cn(
                              "font-mono-tabular font-medium",
                              !graded
                                ? "text-muted-foreground"
                                : res.status === "correct"
                                  ? "text-[var(--ok)]"
                                  : "text-[var(--err)]"
                            )}
                          >
                            {graded
                              ? res.status === "correct"
                                ? `+${formatPts(res.max, isDecimal)}`
                                : `${UI.keyPrefix}: ${q.answer}`
                              : `${formatPts(res.max, isDecimal)} ${UI.ptsUnit}`}
                          </span>
                        </div>

                        <div
                          role="radiogroup"
                          aria-label={`Question ${q.num}`}
                          className="flex flex-wrap gap-1.5"
                        >
                          {labels.map((val) => {
                            const selected = String(picked) === String(val);
                            const isAns = String(val) === String(q.answer);
                            let cls =
                              "border-border bg-card text-foreground hover:border-primary";
                            if (graded && isAns) {
                              cls =
                                "border-[var(--ok)] bg-[var(--ok-bg)] text-[var(--ok)] font-semibold";
                            } else if (graded && selected && !isAns) {
                              cls =
                                "border-[var(--err)] bg-[var(--err-bg)] text-[var(--err)]";
                            } else if (selected) {
                              cls =
                                "border-primary bg-primary text-primary-foreground";
                            }
                            return (
                              <button
                                key={String(val)}
                                type="button"
                                disabled={reviewLocked}
                                aria-pressed={selected}
                                onClick={() => onToggleMcq(q.num, val)}
                                className={cn(
                                  "font-mono-tabular h-9 min-w-[40px] flex-1 cursor-pointer rounded-md border text-xs font-medium transition-colors duration-150 disabled:cursor-default disabled:opacity-100",
                                  cls
                                )}
                              >
                                {val}
                              </button>
                            );
                          })}
                        </div>

                        {graded && q.solutionHtml && (
                          <div className="mt-2">
                            <button
                              type="button"
                              onClick={() =>
                                setOpenOmrSols((prev) => ({
                                  ...prev,
                                  [flagKey]: !prev[flagKey],
                                }))
                              }
                              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                            >
                              {solOpen ? (
                                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : (
                                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              <span>{solOpen ? UI.hideSol : UI.showSol}</span>
                            </button>
                            <AnimatedAccordion open={solOpen}>
                              <div className="mt-2 rounded-lg border border-border bg-muted/40 p-3 text-xs">
                                <RichContent
                                  html={q.solutionHtml}
                                  className="text-muted-foreground"
                                />
                              </div>
                            </AnimatedAccordion>
                          </div>
                        )}
                      </div>
                    );
                  })}

              {exam.mode === "mixed" &&
                filteredPart2.map((p) => {
                  const flagKey = `p2_${p.id}`;
                  const flagged = Boolean(flags[flagKey]);
                  const res = getPart2Status(p, answers);
                  const solOpen = Boolean(openOmrSols[flagKey]);

                  return (
                    <div
                      key={p.id}
                      id={`omr-p2-${p.id}`}
                      className="scroll-mt-2 py-3.5"
                    >
                      <div className="mb-2.5 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-foreground">
                            {p.title}
                          </span>
                          <button
                            type="button"
                            aria-pressed={flagged}
                            aria-label={`${UI.flagLabel} ${p.title}`}
                            onClick={() => onToggleFlag(flagKey)}
                            className={cn(
                              "inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border transition-colors",
                              flagged
                                ? "border-[var(--flag-border)] bg-[var(--flag-bg)] text-[var(--flag)]"
                                : "border-transparent text-muted-foreground hover:border-border hover:bg-muted/50 hover:text-foreground"
                            )}
                          >
                            <Flag
                              className={cn("h-3.5 w-3.5", flagged && "fill-current")}
                              strokeWidth={1.5}
                              aria-hidden="true"
                            />
                          </button>
                        </div>

                        <span
                          className={cn(
                            "font-mono-tabular font-medium",
                            !graded
                              ? "text-muted-foreground"
                              : res.status === "correct"
                                ? "text-[var(--ok)]"
                                : res.status === "partial"
                                  ? "text-[var(--warn)]"
                                  : "text-[var(--err)]"
                          )}
                        >
                          {graded
                            ? `${res.earned} / ${p.totalPts}`
                            : `${p.totalPts} ${UI.ptsUnit}`}
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        {p.fields.map((f) => {
                          const ok = checkPart2Field(f, answers[f.id]);
                          return (
                            <div
                              key={f.id}
                              className="flex flex-wrap items-center gap-2 text-xs"
                            >
                              <RichContent
                                html={f.label}
                                inline
                                className="font-medium text-foreground"
                              />
                              {f.type === "select" && Array.isArray(f.options) ? (
                                <Select
                                  key={`${f.id}-${resetCount}`}
                                  disabled={reviewLocked}
                                  value={String(answers[f.id] ?? "")}
                                  onValueChange={(val) => onChangePart2(f.id, val)}
                                >
                                  <SelectTrigger
                                    className={cn(
                                      "h-9 min-w-[140px] bg-card text-xs disabled:opacity-100",
                                      graded &&
                                        (ok
                                          ? "border-[var(--ok)] bg-[var(--ok-bg)]"
                                          : "border-[var(--err)] bg-[var(--err-bg)]")
                                    )}
                                  >
                                    <SelectValue
                                      placeholder={isEn ? "Select" : "เลือก"}
                                    />
                                  </SelectTrigger>
                                  <SelectContent position="popper">
                                    {f.options.filter(Boolean).map((opt) => (
                                      <SelectItem key={opt} value={opt}>
                                        {formatSelectOption(opt)}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              ) : (
                                <Input
                                  type="text"
                                  disabled={reviewLocked}
                                  value={String(answers[f.id] ?? "")}
                                  onChange={(e) => onChangePart2(f.id, e.target.value)}
                                  placeholder={f.placeholder || ""}
                                  className={cn(
                                    "font-mono-tabular h-9 w-32 bg-card px-2.5 text-xs disabled:opacity-100",
                                    graded &&
                                      (ok
                                        ? "border-[var(--ok)] bg-[var(--ok-bg)]"
                                        : "border-[var(--err)] bg-[var(--err-bg)]")
                                  )}
                                />
                              )}

                              {f.unit && (
                                <span className="text-muted-foreground">{f.unit}</span>
                              )}

                              {graded && !ok && (
                                <span className="font-mono-tabular font-medium text-[var(--err)]">
                                  {UI.keyPrefix}:{" "}
                                  <RichContent
                                    html={String(
                                      f.displayAnswer || f.display || f.expected || ""
                                    )}
                                    inline
                                  />
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {graded && p.solutionHtml && (
                        <div className="mt-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenOmrSols((prev) => ({
                                ...prev,
                                [flagKey]: !prev[flagKey],
                              }))
                            }
                            className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                          >
                            {solOpen ? (
                              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            <span>{solOpen ? UI.hideSol : UI.showSol}</span>
                          </button>
                          <AnimatedAccordion open={solOpen}>
                            <div className="mt-2 rounded-lg border border-border bg-muted/40 p-3 text-xs">
                              <RichContent
                                html={p.solutionHtml}
                                className="text-muted-foreground"
                              />
                            </div>
                          </AnimatedAccordion>
                        </div>
                      )}
                    </div>
                  );
                })}
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
