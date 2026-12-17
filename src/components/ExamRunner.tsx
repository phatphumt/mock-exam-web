"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence, m } from "motion/react";
import {
  Archive,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Flag,
  Grid2x2,
  Pencil,
  RotateCcw,
} from "lucide-react";
import type { ExamDetail, Part1Question, Part2Problem } from "@/lib/types";
import {
  checkPart2Field,
  clearMissedAnswers,
  evaluateExam,
  formatPts,
  getChoiceLabels,
  getIboTable,
  getMcqAnswer,
  getPart1AnswerSig,
  getPart1Status,
  getPart2AnswerSig,
  getPart2Status,
  isDecimalScaleExam,
  type AnswerMap,
  type ReviewFilter,
} from "@/lib/grading";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RichContent } from "./RichContent";
import { DiagramFigure } from "./DiagramFigure";
import {
  AnimatedAccordion,
  AnimatedNumber,
  AnimatedScoreRing,
  CelebrationBurst,
  EASE_OUT,
  SPRING_EXPRESSIVE,
  SPRING_SNAPPY,
} from "./MotionPrimitives";
import { ExamTopBar } from "./exam/ExamTopBar";
import { QuestionNavigator } from "./exam/QuestionNavigator";
import { ReviewToolbar } from "./exam/ReviewToolbar";
import {
  formatSelectOption,
  getExamUiStrings,
  type ExamUiStrings,
} from "./exam/exam-ui";

const SplitWorkspace = dynamic(
  () => import("./exam/SplitWorkspace").then((mod) => mod.SplitWorkspace),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[calc(100vh-56px)] items-center justify-center text-sm text-muted-foreground">
        Loading workspace...
      </div>
    ),
  }
);

interface ExamRunnerProps {
  exam: ExamDetail;
}

const DEFAULT_PAGE_SIZE = 25;
const PREFS_STORAGE_KEY = "phatphummock888_prefs";

interface StoredUiPrefs {
  preferredMode?: "split" | "full";
  checkerWidth?: number;
}

function readUiPrefs(): StoredUiPrefs {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") return parsed as StoredUiPrefs;
  } catch {
    // ignore
  }
  return {};
}

function writeUiPrefs(patch: Partial<StoredUiPrefs>) {
  try {
    const current = readUiPrefs();
    localStorage.setItem(
      PREFS_STORAGE_KEY,
      JSON.stringify({ ...current, ...patch })
    );
  } catch {
    // ignore
  }
}

export function ExamRunner({ exam }: ExamRunnerProps) {
  const isEn = exam.lang === "en";
  const isDecimal = useMemo(() => isDecimalScaleExam(exam), [exam]);
  const iboTable = useMemo(() => getIboTable(exam), [exam]);
  const hasPdfs =
    !exam.isArchived && Boolean(exam.examPdfUrl || exam.solutionsPdfUrl);
  const UI = useMemo(() => getExamUiStrings(isEn), [isEn]);

  const flagStorageKey = `${exam.storageKey}:flags`;

  const [answers, setAnswers] = useState<AnswerMap>({});
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [hydrated, setHydrated] = useState(false);

  const [graded, setGraded] = useState(false);
  const [reviewLocked, setReviewLocked] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>("all");
  const [gradeCount, setGradeCount] = useState(0);
  const [resetCount, setResetCount] = useState(0);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [openSolutions, setOpenSolutions] = useState<Record<string, boolean>>({});
  const [allSolutionsOpen, setAllSolutionsOpen] = useState(false);

  // Navigator & Pagination
  const usePagination = exam.questions.length > 40;
  const [pageSize, setPageSize] = useState<number>(
    usePagination ? DEFAULT_PAGE_SIZE : 0
  );
  const [currentPage, setCurrentPage] = useState(1);
  const [navDialogOpen, setNavDialogOpen] = useState(false);
  const pendingScrollTarget = useRef<string | null>(null);

  // Split View state (iPad 768px+ & Desktop)
  const [isSplitView, setIsSplitView] = useState(false);
  const [showExamPane, setShowExamPane] = useState(true);
  const [showSolPane, setShowSolPane] = useState(false);
  const [solLoaded, setSolLoaded] = useState(false);
  const [checkerWidth, setCheckerWidth] = useState(420);

  // Hydrate answers, flags, and UI prefs
  useEffect(() => {
    try {
      const raw = localStorage.getItem(exam.storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          setAnswers(parsed);
        }
      }
    } catch {
      // ignore
    }

    try {
      const rawFlags = localStorage.getItem(flagStorageKey);
      if (rawFlags) {
        const parsedFlags = JSON.parse(rawFlags);
        if (parsedFlags && typeof parsedFlags === "object") {
          setFlags(parsedFlags);
        }
      }
    } catch {
      // ignore
    }

    const prefs = readUiPrefs();
    if (typeof prefs.checkerWidth === "number" && Number.isFinite(prefs.checkerWidth)) {
      const maxW = Math.round(window.innerWidth * 0.6);
      setCheckerWidth(Math.min(Math.max(Math.round(prefs.checkerWidth), 300), Math.max(340, maxW)));
    }
    if (hasPdfs) {
      if (prefs.preferredMode === "split") {
        setIsSplitView(true);
      } else if (prefs.preferredMode === "full") {
        setIsSplitView(false);
      } else if (window.innerWidth >= 768) {
        setIsSplitView(true);
      }
    }
    setHydrated(true);
  }, [exam.storageKey, flagStorageKey, hasPdfs]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(exam.storageKey, JSON.stringify(answers));
    } catch {
      // ignore
    }
  }, [answers, hydrated, exam.storageKey]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(flagStorageKey, JSON.stringify(flags));
    } catch {
      // ignore
    }
  }, [flags, hydrated, flagStorageKey]);

  // Sync body attribute so ScrollToTopButton hides cleanly in Split View
  useEffect(() => {
    const active = isSplitView && hasPdfs;
    document.body.dataset.splitView = active ? "true" : "false";
    return () => {
      delete document.body.dataset.splitView;
    };
  }, [isSplitView, hasPdfs]);

  useEffect(() => {
    if (!pendingScrollTarget.current) return;
    const targetId = pendingScrollTarget.current;
    pendingScrollTarget.current = null;
    requestAnimationFrame(() => {
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  }, [currentPage, pageSize, reviewFilter]);

  const summary = useMemo(() => evaluateExam(exam, answers), [exam, answers]);

  const flaggedCount = useMemo(
    () => Object.values(flags).filter(Boolean).length,
    [flags]
  );

  // If filter is active but all flags were cleared, fall back to "all"
  useEffect(() => {
    if (reviewFilter === "flagged" && flaggedCount === 0) {
      setReviewFilter("all");
    }
  }, [reviewFilter, flaggedCount]);

  const totalPages = useMemo(() => {
    if (pageSize <= 0) return 1;
    return Math.max(1, Math.ceil(exam.questions.length / pageSize));
  }, [exam.questions.length, pageSize]);

  const visiblePart1 = useMemo(() => {
    if (reviewFilter !== "all") {
      return exam.questions.filter((q) => {
        const st = getPart1Status(exam, q, answers);
        if (reviewFilter === "flagged") return Boolean(flags[`p1_${q.num}`]);
        return st.status === reviewFilter;
      });
    }
    if (pageSize <= 0) return exam.questions;
    const start = (currentPage - 1) * pageSize;
    return exam.questions.slice(start, start + pageSize);
  }, [exam, answers, flags, reviewFilter, pageSize, currentPage]);

  const visiblePart2 = useMemo(() => {
    if (exam.mode !== "mixed") return [];
    if (reviewFilter === "all") return exam.part2;
    return exam.part2.filter((p) => {
      const st = getPart2Status(p, answers);
      if (reviewFilter === "flagged") return Boolean(flags[`p2_${p.id}`]);
      return st.status === reviewFilter;
    });
  }, [exam.mode, exam.part2, answers, flags, reviewFilter]);

  const rangeStart = pageSize <= 0 ? 1 : (currentPage - 1) * pageSize + 1;
  const rangeEnd =
    pageSize <= 0
      ? exam.questions.length
      : Math.min(exam.questions.length, currentPage * pageSize);

  const jumpToPart1 = useCallback(
    (index: number, num: number) => {
      setNavDialogOpen(false);
      if (reviewFilter !== "all") {
        setReviewFilter("all");
        if (pageSize > 0) {
          setCurrentPage(Math.floor(index / pageSize) + 1);
        }
        pendingScrollTarget.current = `q-card-${num}`;
        return;
      }
      if (pageSize > 0) {
        const targetPage = Math.floor(index / pageSize) + 1;
        if (targetPage !== currentPage) {
          pendingScrollTarget.current = `q-card-${num}`;
          setCurrentPage(targetPage);
          return;
        }
      }
      const el = document.getElementById(`q-card-${num}`);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    },
    [pageSize, currentPage, reviewFilter]
  );

  const jumpToPart2 = useCallback(
    (problemId: string) => {
      setNavDialogOpen(false);
      if (reviewFilter !== "all") {
        setReviewFilter("all");
        pendingScrollTarget.current = `p2-card-${problemId}`;
        return;
      }
      const el = document.getElementById(`p2-card-${problemId}`);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    },
    [reviewFilter]
  );

  const toggleFlag = useCallback((key: string) => {
    setFlags((prev) => {
      const next = { ...prev };
      if (next[key]) delete next[key];
      else next[key] = true;
      return next;
    });
  }, []);

  const toggleMcq = useCallback(
    (num: number, val: string | number) => {
      if (reviewLocked) return;
      setAnswers((prev) => {
        const next = { ...prev };
        delete next[`q${num}`];
        if (String(prev[String(num)] ?? prev[`q${num}`]) === String(val)) {
          delete next[String(num)];
        } else {
          next[String(num)] = val;
        }
        return next;
      });
    },
    [reviewLocked]
  );

  const toggleMtf = useCallback(
    (num: number, label: string, val: "T" | "F") => {
      if (reviewLocked) return;
      const key = `${num}_${label}`;
      setAnswers((prev) => {
        const next = { ...prev };
        if (prev[key] === val) delete next[key];
        else next[key] = val;
        return next;
      });
    },
    [reviewLocked]
  );

  const setPart2Val = useCallback(
    (fieldId: string, val: string) => {
      if (reviewLocked) return;
      setAnswers((prev) => ({ ...prev, [fieldId]: val }));
    },
    [reviewLocked]
  );

  const handleGrade = useCallback(
    (scrollTop: boolean) => {
      setGraded(true);
      setReviewLocked(true);
      setReviewFilter("all");
      setGradeCount((c) => c + 1);
      if (scrollTop && !isSplitView) {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    },
    [isSplitView]
  );

  const handleUnlockEdit = useCallback(() => {
    setGraded(false);
    setReviewLocked(false);
    setReviewFilter("all");
  }, []);

  const handleRetryMissed = useCallback(() => {
    setAnswers((prev) => clearMissedAnswers(exam, prev));
    setGraded(false);
    setReviewLocked(false);
    setReviewFilter("all");
    setAllSolutionsOpen(false);
    setOpenSolutions({});
    setResetCount((c) => c + 1);
    if (!isSplitView) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [exam, isSplitView]);

  const handleHideResults = useCallback(() => {
    setGraded(false);
    setReviewLocked(false);
    setReviewFilter("all");
    setAllSolutionsOpen(false);
    setOpenSolutions({});
  }, []);

  const handleToggleAllSolutions = useCallback(() => {
    const next = !allSolutionsOpen;
    setAllSolutionsOpen(next);
    const map: Record<string, boolean> = {};
    if (next) {
      exam.questions.forEach((q) => {
        map[`p1_${q.num}`] = true;
      });
      exam.part2.forEach((p) => {
        map[`p2_${p.id}`] = true;
      });
    }
    setOpenSolutions(map);
  }, [allSolutionsOpen, exam.questions, exam.part2]);

  const executeReset = useCallback(() => {
    setAnswers({});
    setGraded(false);
    setReviewLocked(false);
    setReviewFilter("all");
    setAllSolutionsOpen(false);
    setOpenSolutions({});
    setResetCount((c) => c + 1);
    setResetDialogOpen(false);
    try {
      localStorage.removeItem(exam.storageKey);
    } catch {
      // ignore
    }
  }, [exam.storageKey]);

  const handleToggleSplitView = useCallback(() => {
    setIsSplitView((prev) => {
      const next = !prev;
      writeUiPrefs({ preferredMode: next ? "split" : "full" });
      return next;
    });
  }, []);

  const handleCheckerWidthChange = useCallback((width: number) => {
    setCheckerWidth(width);
    writeUiPrefs({ checkerWidth: width });
  }, []);

  const toggleSolution = useCallback((key: string) => {
    setOpenSolutions((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  }, []);

  const progressRatio =
    summary.totalItems > 0
      ? Math.min(1, summary.doneItems / summary.totalItems)
      : 0;
  const scoreRatio =
    summary.maxTotal > 0 ? summary.earnedTotal / summary.maxTotal : 0;
  const isHighScore = scoreRatio >= 0.75;
  const missedCount =
    summary.wrongQCount + summary.partialQCount + summary.unansweredQCount;

  const renderDiagram = useCallback(
    (item: { svg?: string; diagram?: string }) => {
      const svg = item.svg || (item.diagram ? exam.diagrams[item.diagram] : "");
      if (!svg) return null;
      return <DiagramFigure html={svg} isEn={isEn} />;
    },
    [exam.diagrams, isEn]
  );

  const metaParts = [exam.subtitle, exam.summary || exam.formatSummary].filter(
    Boolean
  );

  return (
    <div className={isEn ? "lang-en" : ""}>
      <ExamTopBar
        exam={exam}
        UI={UI}
        hasPdfs={hasPdfs}
        isSplitView={isSplitView}
        showExamPane={showExamPane}
        showSolPane={showSolPane}
        doneItems={summary.doneItems}
        totalItems={summary.totalItems}
        flaggedCount={flaggedCount}
        onToggleSplitView={handleToggleSplitView}
        onToggleExamPane={() => setShowExamPane((v) => !v)}
        onToggleSolPane={() =>
          setShowSolPane((v) => {
            if (!v) setSolLoaded(true);
            return !v;
          })
        }
        onOpenNavigator={() => setNavDialogOpen(true)}
      />

      {isSplitView && hasPdfs ? (
        <SplitWorkspace
          exam={exam}
          UI={UI}
          isEn={isEn}
          isDecimal={isDecimal}
          iboTable={iboTable}
          answers={answers}
          flags={flags}
          flaggedCount={flaggedCount}
          graded={graded}
          reviewLocked={reviewLocked}
          gradeCount={gradeCount}
          resetCount={resetCount}
          summary={summary}
          reviewFilter={reviewFilter}
          onFilterChange={setReviewFilter}
          showExamPane={showExamPane}
          showSolPane={showSolPane}
          solLoaded={solLoaded}
          checkerWidth={checkerWidth}
          onCheckerWidthChange={handleCheckerWidthChange}
          onToggleMcq={toggleMcq}
          onToggleMtf={toggleMtf}
          onChangePart2={setPart2Val}
          onToggleFlag={toggleFlag}
          onGrade={() => handleGrade(false)}
          onUnlockEdit={handleUnlockEdit}
          onRetryMissed={handleRetryMissed}
          onHideResults={handleHideResults}
          onOpenResetDialog={() => setResetDialogOpen(true)}
        />
      ) : (
        /* FULL QUESTION MODE */
        <>
          <div className="mx-auto flex max-w-[1064px] items-start gap-7 px-4 pb-28 pt-6 sm:px-6 sm:pt-8">
            <main id="main-content" className="mx-auto min-w-0 w-full max-w-[768px] flex-1 xl:mx-0">
              {/* Exam Header Sheet */}
              <m.section
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.32, ease: EASE_OUT }}
              >
                <Card className="mb-6 gap-0 p-6">
                  {exam.isArchived && (
                    <Alert className="mb-3 bg-muted/50">
                      <Archive
                        className="h-4 w-4 text-muted-foreground"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                      <AlertDescription className="text-xs font-medium text-muted-foreground">
                        {UI.archivedBanner}
                      </AlertDescription>
                    </Alert>
                  )}

                  <h1 className="m-0 mb-2 text-2xl font-semibold leading-snug tracking-[-0.02em] text-foreground">
                    {exam.title}
                  </h1>
                  {metaParts.length > 0 && (
                    <div className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                      {metaParts.map((part, i) => (
                        <React.Fragment key={i}>
                          {i > 0 && (
                            <span
                              aria-hidden="true"
                              className="text-muted-foreground/70"
                            >
                              ·
                            </span>
                          )}
                          <span>{part}</span>
                        </React.Fragment>
                      ))}
                    </div>
                  )}
                  {exam.instructionsHtml && (
                    <RichContent
                      html={exam.instructionsHtml}
                      className="border-t border-border pt-3 text-sm text-muted-foreground"
                    />
                  )}
                </Card>
              </m.section>

              {/* Animated Score Banner + Review Toolbar */}
              <AnimatePresence>
                {graded && (
                  <m.section
                    key={`score-${gradeCount}`}
                    initial={{ opacity: 0, y: -12, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -8, scale: 0.98 }}
                    transition={SPRING_EXPRESSIVE}
                  >
                    <Card className="relative mb-6 gap-0 overflow-visible border border-primary/25 bg-accent p-6 ring-0">
                      <CelebrationBurst active={isHighScore} />
                      <div className="flex items-center gap-4">
                        <AnimatedScoreRing
                          ratio={scoreRatio}
                          isHigh={isHighScore}
                        />
                        <div>
                          <div className="text-xs font-medium text-primary">
                            {UI.scoreLabel}
                          </div>
                          <div className="font-mono-tabular text-2xl font-semibold text-foreground">
                            <AnimatedNumber
                              value={summary.earnedTotal}
                              isDecimal={isDecimal}
                            />{" "}
                            / {formatPts(summary.maxTotal, isDecimal)}
                          </div>
                          <div className="mt-0.5 text-sm text-muted-foreground">
                            {exam.mode === "mtf"
                              ? isEn
                                ? `${summary.correctStmtsTotal} / ${summary.totalStmts} statements correct (${summary.fullQCount} / ${exam.questions.length} full-score questions)`
                                : `ถูก ${summary.correctStmtsTotal} / ${summary.totalStmts} ข้อย่อย (ได้คะแนนเต็ม ${summary.fullQCount} / ${exam.questions.length} ข้อ)`
                              : isEn
                                ? `${summary.fullQCount} / ${exam.questions.length} correct`
                                : `ถูก ${summary.fullQCount} / ${exam.questions.length} ข้อ`}
                          </div>
                        </div>
                      </div>

                      <ReviewToolbar
                        graded={graded}
                        reviewLocked={reviewLocked}
                        summary={summary}
                        flaggedCount={flaggedCount}
                        isDecimal={isDecimal}
                        isMixed={exam.mode === "mixed"}
                        isEn={isEn}
                        reviewFilter={reviewFilter}
                        onFilterChange={setReviewFilter}
                        onUnlockEdit={handleUnlockEdit}
                        onRetryMissed={handleRetryMissed}
                        onHideResults={handleHideResults}
                        allSolutionsOpen={allSolutionsOpen}
                        onToggleAllSolutions={handleToggleAllSolutions}
                        UI={UI}
                      />
                    </Card>
                  </m.section>
                )}
              </AnimatePresence>

              {/* Pre-grade Flag Filter strip */}
              {!graded && (
                <ReviewToolbar
                  graded={false}
                  reviewLocked={false}
                  summary={summary}
                  flaggedCount={flaggedCount}
                  isDecimal={isDecimal}
                  isMixed={exam.mode === "mixed"}
                  isEn={isEn}
                  reviewFilter={reviewFilter}
                  onFilterChange={setReviewFilter}
                  onUnlockEdit={handleUnlockEdit}
                  onRetryMissed={handleRetryMissed}
                  onHideResults={handleHideResults}
                  UI={UI}
                />
              )}

              {/* Pagination Strip (large exams when showing all questions) */}
              {usePagination && reviewFilter === "all" && (
                <Card className="mb-6 gap-0 overflow-hidden py-0">
                  <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tabular text-xs font-medium text-foreground">
                        {rangeStart}–{rangeEnd} {UI.of} {exam.questions.length}
                      </span>
                      <div className="ml-1 inline-flex items-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          aria-label={UI.prev}
                          disabled={currentPage <= 1 || pageSize <= 0}
                          onClick={() => {
                            setCurrentPage((p) => Math.max(1, p - 1));
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                          className="h-8 w-8 text-muted-foreground hover:text-foreground"
                        >
                          <ChevronLeft
                            className="h-4 w-4"
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          aria-label={UI.next}
                          disabled={currentPage >= totalPages || pageSize <= 0}
                          onClick={() => {
                            setCurrentPage((p) => Math.min(totalPages, p + 1));
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                          className="h-8 w-8 text-muted-foreground hover:text-foreground"
                        >
                          <ChevronRight
                            className="h-4 w-4"
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                        </Button>
                      </div>
                    </div>

                    <Tabs
                      value={String(pageSize)}
                      onValueChange={(v) => {
                        setPageSize(Number(v));
                        setCurrentPage(1);
                      }}
                    >
                      <TabsList
                        aria-label="Questions per page"
                        className="h-8 bg-secondary p-0.5"
                      >
                        {[25, 50, 0].map((sz) => (
                          <TabsTrigger
                            key={sz}
                            value={String(sz)}
                            className="font-mono-tabular h-6 px-2 text-xs"
                          >
                            {sz === 0 ? UI.allPages : sz}
                          </TabsTrigger>
                        ))}
                      </TabsList>
                    </Tabs>
                  </div>
                </Card>
              )}

              {/* Empty Filter State */}
              {visiblePart1.length === 0 && visiblePart2.length === 0 ? (
                <Card className="p-10 text-center">
                  <p className="mb-3 text-sm text-muted-foreground">
                    {UI.emptyFilter}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setReviewFilter("all")}
                    className="mx-auto"
                  >
                    {UI.showAllQuestions}
                  </Button>
                </Card>
              ) : (
                <>
                  {/* Part 1 Header */}
                  {exam.mode === "mixed" && visiblePart1.length > 0 && (
                    <div className="mb-4 flex items-baseline justify-between border-b border-border pb-2 text-sm">
                      <span className="font-medium text-foreground">
                        {exam.part1Title || "Part 1"}
                      </span>
                      <span className="font-mono-tabular text-xs text-muted-foreground">
                        {exam.part1Meta || ""}
                      </span>
                    </div>
                  )}

                  {/* Part 1 Questions */}
                  <AnimatePresence mode="wait" initial={false}>
                    <m.div
                      key={`page-${currentPage}-${pageSize}-${reviewFilter}`}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.22, ease: EASE_OUT }}
                      className="space-y-4"
                    >
                      {visiblePart1.map((q, idx) => {
                        const flagKey = `p1_${q.num}`;
                        return (
                          <Part1Card
                            key={q.id}
                            index={idx}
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
                            iboTable={iboTable}
                            UI={UI}
                            solOpen={Boolean(openSolutions[flagKey])}
                            onToggleFlag={toggleFlag}
                            onToggleSol={toggleSolution}
                            onToggleMcq={toggleMcq}
                            onToggleMtf={toggleMtf}
                            renderDiagram={renderDiagram}
                          />
                        );
                      })}
                    </m.div>
                  </AnimatePresence>

                  {/* Part 2 Section */}
                  {exam.mode === "mixed" && visiblePart2.length > 0 && (
                    <div className="mt-8">
                      <div className="mb-4 flex items-baseline justify-between border-b border-border pb-2 text-sm">
                        <span className="font-medium text-foreground">
                          {exam.part2Title || "Part 2"}
                        </span>
                        <span className="font-mono-tabular text-xs text-muted-foreground">
                          {exam.part2Meta || ""}
                        </span>
                      </div>
                      <div className="space-y-4">
                        {visiblePart2.map((p, idx) => {
                          const flagKey = `p2_${p.id}`;
                          return (
                            <Part2Card
                              key={p.id}
                              index={idx}
                              p={p}
                              answers={answers}
                              answerSig={getPart2AnswerSig(p, answers)}
                              flagKey={flagKey}
                              flagged={Boolean(flags[flagKey])}
                              graded={graded}
                              reviewLocked={reviewLocked}
                              isEn={isEn}
                              resetCount={resetCount}
                              UI={UI}
                              solOpen={Boolean(openSolutions[flagKey])}
                              onToggleFlag={toggleFlag}
                              onToggleSol={toggleSolution}
                              onChangeField={setPart2Val}
                              renderDiagram={renderDiagram}
                            />
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}
            </main>

            {/* Always-on Desktop Right Navigator Rail */}
            <aside
              aria-label={UI.jumpGrid}
              className="sticky top-[76px] hidden max-h-[calc(100vh-156px)] w-[264px] shrink-0 xl:block"
            >
              <Card className="max-h-[calc(100vh-156px)] gap-0 overflow-y-auto p-4">
                <div className="mb-3 flex items-center justify-between border-b border-border pb-2.5">
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {UI.jumpGrid}
                  </span>
                </div>
                <QuestionNavigator
                  exam={exam}
                  answers={answers}
                  flags={flags}
                  graded={graded}
                  isEn={isEn}
                  UI={UI}
                  variant="rail"
                  doneItems={summary.doneItems}
                  totalItems={summary.totalItems}
                  flaggedCount={flaggedCount}
                  onJumpPart1={jumpToPart1}
                  onJumpPart2={jumpToPart2}
                />
              </Card>
            </aside>
          </div>

          {/* Sticky Bottom Progress & Action Bar */}
          <footer className="fixed bottom-0 left-0 right-0 z-30 border-t border-border bg-card/95 backdrop-blur-sm">
            <Progress
              value={progressRatio * 100}
              className="h-1 w-full rounded-none"
            />
            <div className="mx-auto flex h-14 max-w-[1064px] items-center justify-between gap-3 px-4 sm:px-6">
              <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground sm:gap-2.5 sm:text-sm">
                <div className="font-mono-tabular shrink-0 whitespace-nowrap">
                  <span className="hidden sm:inline">{UI.answered} </span>
                  <span className="font-semibold text-foreground">
                    {summary.doneItems} / {summary.totalItems}
                  </span>{" "}
                  <span className="hidden font-sans text-muted-foreground sm:inline">
                    {exam.mode === "mtf"
                      ? isEn
                        ? "items"
                        : "ข้อย่อย"
                      : isEn
                        ? "questions"
                        : "ข้อ"}
                  </span>
                </div>

                {flaggedCount > 0 && (
                  <button
                    type="button"
                    aria-pressed={reviewFilter === "flagged"}
                    onClick={() =>
                      setReviewFilter((prev) =>
                        prev === "flagged" ? "all" : "flagged"
                      )
                    }
                    className={cn(
                      "font-mono-tabular inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-md border px-2 text-xs font-medium transition-colors",
                      reviewFilter === "flagged"
                        ? "border-[var(--flag)] bg-[var(--flag)] text-white"
                        : "border-[var(--flag-border)] bg-[var(--flag-bg)] text-[var(--flag)]"
                    )}
                  >
                    <Flag className="h-3 w-3 fill-current" aria-hidden="true" />
                    <span>{flaggedCount}</span>
                  </button>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setNavDialogOpen(true)}
                  aria-label={UI.jumpGrid}
                  className="h-9 gap-1.5 px-2.5 text-xs xl:hidden"
                >
                  <Grid2x2 className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  <span className="hidden sm:inline">{UI.jumpGrid}</span>
                </Button>

                {reviewLocked ? (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleUnlockEdit}
                      className="h-9 gap-1.5 text-xs sm:text-sm"
                    >
                      <Pencil className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                      <span>{UI.editAnswers}</span>
                    </Button>
                    {missedCount > 0 && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={handleRetryMissed}
                        className="h-9 gap-1.5 px-3.5 text-xs sm:text-sm"
                      >
                        <RotateCcw className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                        <span>{UI.retryMissed}</span>
                      </Button>
                    )}
                  </>
                ) : (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setResetDialogOpen(true)}
                      className="h-9 gap-1.5 text-xs text-muted-foreground hover:text-foreground sm:text-sm"
                    >
                      <RotateCcw className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                      <span className="hidden sm:inline">{UI.reset}</span>
                    </Button>
                    <m.div
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.96 }}
                      transition={SPRING_SNAPPY}
                    >
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => handleGrade(true)}
                        className="h-9 gap-1.5 px-4 text-xs sm:text-sm"
                      >
                        <Check className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                        <span>{UI.check}</span>
                      </Button>
                    </m.div>
                  </>
                )}
              </div>
            </div>
          </footer>

          {/* Mobile / Tablet Question Navigator Dialog */}
          <Dialog open={navDialogOpen} onOpenChange={setNavDialogOpen}>
            <DialogContent className="max-h-[82vh] overflow-y-auto sm:max-w-md">
              <DialogHeader>
                <DialogTitle className="text-base font-semibold">
                  {UI.jumpGrid}
                </DialogTitle>
              </DialogHeader>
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
            </DialogContent>
          </Dialog>
        </>
      )}

      {/* Reset Answers Confirmation AlertDialog */}
      <AlertDialog open={resetDialogOpen} onOpenChange={setResetDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{UI.confirmReset}</AlertDialogTitle>
            <AlertDialogDescription>{UI.confirmResetDesc}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{UI.cancel}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={executeReset}>
              {UI.reset}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

const Part1Card = React.memo(
  function Part1Card({
    index,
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
  }: {
    index: number;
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
    iboTable: Record<number, number>;
    UI: ExamUiStrings;
    solOpen: boolean;
    onToggleFlag: (key: string) => void;
    onToggleSol: (key: string) => void;
    onToggleMcq: (num: number, val: string | number) => void;
    onToggleMtf: (num: number, label: string, val: "T" | "F") => void;
    renderDiagram: (item: { svg?: string; diagram?: string }) => React.ReactNode;
  }) {
  const paddedNum = String(q.num).padStart(2, "0");
  const statusInfo = getPart1Status(exam, q, answers);

  let cardRing = "";
  let statusText = `${formatPts(statusInfo.max, isDecimal)} ${UI.ptsUnit}`;
  let statusBadgeCls = "border-border text-muted-foreground";

  if (graded) {
    if (exam.mode === "mtf") {
      if (statusInfo.status === "correct") {
        cardRing = "ring-[var(--ok-border)]";
        statusText = `${UI.correctLabel} +${formatPts(statusInfo.earned, isDecimal)} (${statusInfo.correctCount}/${statusInfo.totalSub})`;
        statusBadgeCls =
          "border-[var(--ok-border)] bg-[var(--ok-bg)] text-[var(--ok)]";
      } else if (statusInfo.status === "partial") {
        cardRing = "ring-[var(--warn-border)]";
        statusText = `${UI.partialLabel} +${formatPts(statusInfo.earned, isDecimal)} (${statusInfo.correctCount}/${statusInfo.totalSub})`;
        statusBadgeCls =
          "border-[var(--warn-border)] bg-[var(--warn-bg)] text-[var(--warn)]";
      } else {
        cardRing = "ring-[var(--err-border)]";
        const lbl =
          statusInfo.status === "unanswered"
            ? UI.unansweredLabel
            : UI.wrongLabel;
        statusText = `${lbl} +${formatPts(0, isDecimal)} (${statusInfo.correctCount}/${statusInfo.totalSub})`;
        statusBadgeCls =
          "border-[var(--err-border)] bg-[var(--err-bg)] text-[var(--err)]";
      }
    } else {
      if (statusInfo.status === "correct") {
        cardRing = "ring-[var(--ok-border)]";
        statusText = `${UI.correctLabel} (+${formatPts(statusInfo.max, isDecimal)})`;
        statusBadgeCls =
          "border-[var(--ok-border)] bg-[var(--ok-bg)] text-[var(--ok)]";
      } else {
        cardRing = "ring-[var(--err-border)]";
        statusText =
          statusInfo.status === "wrong"
            ? `${UI.wrongLabel} (${UI.keyPrefix}: ${q.answer})`
            : `${UI.unansweredLabel} (${UI.keyPrefix}: ${q.answer})`;
        statusBadgeCls =
          "border-[var(--err-border)] bg-[var(--err-bg)] text-[var(--err)]";
      }
    }
  }

  const labels = getChoiceLabels(exam, q);
  const pickedMcq = getMcqAnswer(answers, q.num);

  return (
    <m.section
      id={`q-card-${q.num}`}
      initial={index < 8 ? { opacity: 0, y: 10 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.28,
        delay: Math.min(index, 7) * 0.03,
        ease: EASE_OUT,
      }}
      className="cv-card scroll-mt-20"
    >
      <Card
        className={cn(
          "gap-0 p-5 transition-colors duration-200 sm:p-6",
          cardRing
        )}
      >
        <div className="mb-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="font-mono-tabular text-sm font-semibold text-foreground">
              {paddedNum}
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

          <m.div
            key={statusText}
            initial={graded ? { opacity: 0, y: -4 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: EASE_OUT }}
          >
            <Badge
              variant="outline"
              className={cn(
                "font-mono-tabular text-xs font-medium",
                statusBadgeCls
              )}
            >
              {statusText}
            </Badge>
          </m.div>
        </div>

        <RichContent html={q.stem} className="mb-4 text-foreground" />

        {Array.isArray(q.statements) && q.statements.length > 0 && (
          <ul className="mb-4 list-disc space-y-1 pl-5 text-foreground">
            {q.statements.map((st, idx) => (
              <li key={idx}>
                <RichContent html={st} inline />
              </li>
            ))}
          </ul>
        )}

        {renderDiagram(q)}

        {q.promptEnd && (
          <RichContent html={q.promptEnd} className="mb-4 text-foreground" />
        )}

        {exam.mode === "mtf" ? (
          <div>
            <p className="mb-3 text-sm font-medium text-muted-foreground">
              {q.leadIn || exam.defaultLeadIn || "ข้อความต่อไปนี้ถูกหรือผิด"}
            </p>
            <div className="divide-y divide-border overflow-hidden rounded-lg border border-border">
              {(q.stmts || []).map((s) => {
                const keyId = `${q.num}_${s.label}`;
                const chosen = answers[keyId];
                const isOk = chosen === s.key;
                return (
                  <div
                    key={s.label}
                    className={cn(
                      "flex items-start gap-3 p-3 transition-colors duration-200",
                      graded && (isOk ? "bg-[var(--ok-bg)]" : "bg-[var(--err-bg)]")
                    )}
                  >
                    <span className="font-mono-tabular w-5 shrink-0 font-medium text-foreground">
                      {s.label}.
                    </span>
                    <div className="min-w-0 flex-1">
                      <RichContent html={s.html} />
                      {graded && !isOk && (
                        <m.div
                          initial={{ opacity: 0, y: -3 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="mt-1 text-xs font-medium text-[var(--err)]"
                        >
                          {UI.keyPrefix}:{" "}
                          {s.key === "T"
                            ? isEn
                              ? "True (T)"
                              : "ถูก (T)"
                            : isEn
                              ? "False (F)"
                              : "ผิด (F)"}
                        </m.div>
                      )}
                    </div>
                    <div
                      role="group"
                      aria-label={`Q${q.num} ${s.label}`}
                      className="relative flex shrink-0 gap-0.5 overflow-hidden rounded-md border border-border bg-card p-0.5"
                    >
                      {(["T", "F"] as const).map((opt) => {
                        const active = chosen === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            disabled={reviewLocked}
                            aria-pressed={active}
                            onClick={() => onToggleMtf(q.num, s.label, opt)}
                            className={cn(
                              "font-mono-tabular relative h-8 w-9 cursor-pointer rounded text-xs font-medium transition-colors duration-150 disabled:cursor-default disabled:opacity-100",
                              active
                                ? "bg-primary text-primary-foreground"
                                : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                            )}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div
            role="radiogroup"
            aria-label={`Question ${q.num}`}
            className="space-y-2"
          >
            {(q.choices || []).map((txt, idx) => {
              const badgeVal = labels[idx];
              const selected = String(pickedMcq) === String(badgeVal);
              const isAns = String(badgeVal) === String(q.answer);
              let cls =
                "border-border bg-card hover:border-primary/50 hover:bg-muted/40";
              if (graded && isAns) {
                cls = "border-[var(--ok-border)] bg-[var(--ok-bg)]";
              } else if (graded && selected && !isAns) {
                cls = "border-[var(--err-border)] bg-[var(--err-bg)]";
              } else if (selected) {
                cls = "border-primary bg-accent";
              }
              return (
                <m.button
                  key={idx}
                  type="button"
                  disabled={reviewLocked}
                  aria-pressed={selected}
                  whileTap={reviewLocked ? undefined : { scale: 0.988 }}
                  transition={SPRING_SNAPPY}
                  onClick={() => onToggleMcq(q.num, badgeVal)}
                  className={cn(
                    "flex w-full cursor-pointer items-start gap-3 rounded-lg border px-4 py-3 text-left transition-[background-color,border-color] duration-150 disabled:cursor-default disabled:opacity-100",
                    cls
                  )}
                >
                  <m.span
                    animate={{ scale: selected ? [1, 1.14, 1] : 1 }}
                    transition={SPRING_SNAPPY}
                    className={cn(
                      "font-mono-tabular mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-medium transition-colors duration-150",
                      selected
                        ? "bg-primary text-primary-foreground"
                        : "border border-border bg-muted/60 text-muted-foreground"
                    )}
                  >
                    {badgeVal}
                  </m.span>
                  <RichContent html={txt} inline className="min-w-0 flex-1" />
                </m.button>
              );
            })}
          </div>
        )}

        {/* Solution toggle (only revealed after grading) */}
        {graded && (
          <div className="mt-4 border-t border-border pt-3">
            <Button
              type="button"
              variant="link"
              size="sm"
              aria-expanded={solOpen}
              onClick={() => onToggleSol(flagKey)}
              className="h-auto gap-2 px-0 text-xs"
            >
              {solOpen ? (
                <EyeOff className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              )}
              <span>{solOpen ? UI.hideSol : UI.showSol}</span>
            </Button>

            <AnimatedAccordion open={solOpen}>
              <div className="mt-3 rounded-lg border border-border bg-muted/40 p-4 text-sm">
                {exam.mode === "mtf" ? (
                  <div>
                    <div className="font-mono-tabular mb-2 text-xs font-medium text-foreground">
                      {isEn ? "Key" : "เฉลยข้อ"} {paddedNum}:{" "}
                      {(q.stmts || []).map((s) => `${s.label}:${s.key}`).join("  ")}
                    </div>
                    <div className="space-y-2">
                      {(q.stmts || []).map((s) => (
                        <div key={s.label} className="flex items-start gap-2">
                          <Badge
                            variant="outline"
                            className={cn(
                              "font-mono-tabular shrink-0 rounded text-xs font-medium",
                              s.key === "T"
                                ? "border-[var(--ok-border)] bg-[var(--ok-bg)] text-[var(--ok)]"
                                : "border-[var(--err-border)] bg-[var(--err-bg)] text-[var(--err)]"
                            )}
                          >
                            {s.label}.{" "}
                            {s.key === "T"
                              ? isEn
                                ? "True"
                                : "ถูก"
                              : isEn
                                ? "False"
                                : "ผิด"}
                          </Badge>
                          <RichContent
                            html={s.expHtml || ""}
                            className="min-w-0 flex-1 text-muted-foreground"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="mb-1 text-xs font-medium text-foreground">
                      {isEn ? "Solution" : "เฉลยข้อ"} {paddedNum}:{" "}
                      {isEn ? "Choice" : "คำตอบ"} {q.answer}
                    </div>
                    <RichContent
                      html={q.solutionHtml || ""}
                      className="text-muted-foreground"
                    />
                  </div>
                )}
              </div>
            </AnimatedAccordion>
          </div>
        )}
      </Card>
    </m.section>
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

const Part2Card = React.memo(
  function Part2Card({
    index,
    p,
    answers,
    flagKey,
    flagged,
    graded,
    reviewLocked,
    isEn,
    resetCount,
    UI,
    solOpen,
    onToggleFlag,
    onToggleSol,
    onChangeField,
    renderDiagram,
  }: {
    index: number;
    p: Part2Problem;
    answers: AnswerMap;
    answerSig: string;
    flagKey: string;
    flagged: boolean;
    graded: boolean;
    reviewLocked: boolean;
    isEn: boolean;
    resetCount: number;
    UI: ExamUiStrings;
    solOpen: boolean;
    onToggleFlag: (key: string) => void;
    onToggleSol: (key: string) => void;
    onChangeField: (fieldId: string, val: string) => void;
    renderDiagram: (item: { svg?: string; diagram?: string }) => React.ReactNode;
  }) {
  const statusInfo = getPart2Status(p, answers);

  let cardRing = "";
  if (graded) {
    if (statusInfo.status === "correct") cardRing = "ring-[var(--ok-border)]";
    else if (statusInfo.status === "partial") cardRing = "ring-[var(--warn-border)]";
    else cardRing = "ring-[var(--err-border)]";
  }

  return (
    <m.section
      id={`p2-card-${p.id}`}
      initial={index < 8 ? { opacity: 0, y: 10 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.28,
        delay: Math.min(index, 7) * 0.03,
        ease: EASE_OUT,
      }}
      className="cv-card scroll-mt-20"
    >
      <Card
        className={cn(
          "gap-0 p-5 transition-colors duration-200 sm:p-6",
          cardRing
        )}
      >
        <div className="mb-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-foreground">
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
          <Badge
            variant="outline"
            className="font-mono-tabular border-border text-xs font-medium text-muted-foreground"
          >
            {graded ? `${statusInfo.earned} / ${p.totalPts}` : `${p.totalPts}`}{" "}
            {UI.ptsUnit}
          </Badge>
        </div>

        <RichContent html={p.stem} className="mb-4 text-foreground" />
        {renderDiagram(p)}

        <div className="mt-4 space-y-3 rounded-lg border border-border bg-muted/40 p-4">
          {p.fields.map((f) => {
            const ok = checkPart2Field(f, answers[f.id]);
            return (
              <div key={f.id} className="flex flex-wrap items-center gap-3 text-sm">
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
                    onValueChange={(val) => onChangeField(f.id, val)}
                  >
                    <SelectTrigger
                      className={cn(
                        "h-9 min-w-[160px] bg-card disabled:opacity-100",
                        graded &&
                          (ok
                            ? "border-[var(--ok)] bg-[var(--ok-bg)]"
                            : "border-[var(--err)] bg-[var(--err-bg)]")
                      )}
                    >
                      <SelectValue placeholder={isEn ? "Select" : "เลือก"} />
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
                    onChange={(e) => onChangeField(f.id, e.target.value)}
                    placeholder={f.placeholder || ""}
                    className={cn(
                      "font-mono-tabular h-9 w-40 bg-card text-sm disabled:opacity-100",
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
                  <span className="font-mono-tabular text-xs font-medium text-[var(--err)]">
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
          <div className="mt-4 border-t border-border pt-3">
            <Button
              type="button"
              variant="link"
              size="sm"
              aria-expanded={solOpen}
              onClick={() => onToggleSol(flagKey)}
              className="h-auto gap-2 px-0 text-xs"
            >
              {solOpen ? (
                <EyeOff className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              )}
              <span>{solOpen ? UI.hideSol : UI.showSol}</span>
            </Button>
            <AnimatedAccordion open={solOpen}>
              <div className="mt-3 rounded-lg border border-border bg-muted/40 p-4 text-sm">
                <div className="mb-1 text-xs font-medium text-foreground">
                  {p.title}
                </div>
                <RichContent
                  html={p.solutionHtml}
                  className="text-muted-foreground"
                />
              </div>
            </AnimatedAccordion>
          </div>
        )}
      </Card>
    </m.section>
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
