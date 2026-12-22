"use client";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Flag, LayoutGrid } from "lucide-react";
import type { ExamDetail } from "@/lib/types";
import {
  clearMissedAnswers,
  evaluateExam,
  formatPts,
  getIboTable,
  getPart1AnswerSig,
  getPart1Status,
  getPart2AnswerSig,
  getPart2Status,
  isDecimalScaleExam,
  type AnswerMap,
  type ReviewFilter,
} from "@/lib/grading";
import { scrollToId } from "@/lib/scroll-to";
import { readUiPrefs, SPLIT_MIN_WIDTH, writeUiPrefs } from "@/lib/ui-prefs";
import { useStoredState } from "@/hooks/use-stored-state";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { PopIn } from "./MotionPrimitives";
import { RichContent } from "./RichContent";
import { DiagramFigure } from "./DiagramFigure";
import { ExamTopBar } from "./exam/ExamTopBar";
import { DEFAULT_PAGE_SIZE, Pager } from "./exam/Pager";
import { Part1Card, Part2Card } from "./exam/QuestionCards";
import { QuestionNavigator } from "./exam/QuestionNavigator";
import { ReviewToolbar } from "./exam/ReviewToolbar";
import { getExamUiStrings } from "./exam/exam-ui";

const loadSplitWorkspace = () =>
  import("./exam/SplitWorkspace").then((mod) => mod.SplitWorkspace);
const SplitWorkspace = dynamic(loadSplitWorkspace, { ssr: false });

// Laptops and tablets open in PDF view, so fetch it alongside the page instead of after it
if (typeof window !== "undefined" && window.innerWidth >= SPLIT_MIN_WIDTH) {
  void loadSplitWorkspace();
}

const loadDialogs = () => import("./exam/ExamDialogs");
const ResetDialog = dynamic(() => loadDialogs().then((mod) => mod.ResetDialog), { ssr: false });
const NavigatorDialog = dynamic(() => loadDialogs().then((mod) => mod.NavigatorDialog), {
  ssr: false,
});

interface ExamRunnerProps {
  exam: ExamDetail;
}

const NO_ANSWERS: AnswerMap = {};
const NO_FLAGS: Record<string, boolean> = {};

export function ExamRunner({ exam }: ExamRunnerProps) {
  const isEn = exam.lang === "en";
  const isDecimal = useMemo(() => isDecimalScaleExam(exam), [exam]);
  const iboTable = useMemo(() => getIboTable(exam), [exam]);
  // The server blanks these URLs for archived exams unless the exam is publicly shared
  const hasPdfs = Boolean(exam.examPdfUrl || exam.solutionsPdfUrl);
  const UI = useMemo(() => getExamUiStrings(isEn), [isEn]);

  const [answers, setAnswers] = useStoredState(exam.storageKey, NO_ANSWERS);
  const [flags, setFlags] = useStoredState(`${exam.storageKey}:flags`, NO_FLAGS);
  const [viewChosen, setViewChosen] = useState(false);

  const [graded, setGraded] = useState(false);
  const [reviewLocked, setReviewLocked] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>("all");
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

  // Choose the view before the first paint after load
  useLayoutEffect(() => {
    const prefs = readUiPrefs();
    if (typeof prefs.checkerWidth === "number" && Number.isFinite(prefs.checkerWidth)) {
      const maxW = Math.round(window.innerWidth * 0.6);
      setCheckerWidth(Math.min(Math.max(Math.round(prefs.checkerWidth), 300), Math.max(340, maxW)));
    }
    if (hasPdfs) {
      setIsSplitView(
        prefs.preferredMode
          ? prefs.preferredMode === "split"
          : window.innerWidth >= SPLIT_MIN_WIDTH
      );
    }
    setViewChosen(true);
  }, [hasPdfs]);

  // Have the dialogs ready before they are asked for, once the page has settled
  useEffect(() => {
    const timer = setTimeout(loadDialogs, 1500);
    return () => clearTimeout(timer);
  }, []);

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
    requestAnimationFrame(() => scrollToId(targetId));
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

  const jumpToPart1 = useCallback(
    (index: number, num: string) => {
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
      scrollToId(`q-card-${num}`);
    },
    [pageSize, currentPage, reviewFilter]
  );

  const jumpToPart2 = useCallback(
    (_: number, problemId: string) => {
      setNavDialogOpen(false);
      if (reviewFilter !== "all") {
        setReviewFilter("all");
        pendingScrollTarget.current = `p2-card-${problemId}`;
        return;
      }
      scrollToId(`p2-card-${problemId}`);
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

  const metaParts = Array.from(
    new Set(
      [exam.subject, exam.level, exam.subtitle, exam.summary || exam.formatSummary].filter(Boolean)
    )
  );

  const goToPage = (page: number) => {
    setCurrentPage(Math.min(totalPages, Math.max(1, page)));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const navigatorProps = {
    exam,
    answers,
    flags,
    graded,
    isEn,
    UI,
    doneItems: summary.doneItems,
    totalItems: summary.totalItems,
    flaggedCount,
    onJumpPart1: jumpToPart1,
    onJumpPart2: jumpToPart2,
  };

  const pager = usePagination && reviewFilter === "all" && (
    <Pager
      page={currentPage}
      pageSize={pageSize}
      totalPages={totalPages}
      totalQuestions={exam.questions.length}
      isEn={isEn}
      UI={UI}
      onPageChange={goToPage}
      onPageSizeChange={(size) => {
        setPageSize(size);
        setCurrentPage(1);
      }}
    />
  );

  return (
    <div lang={exam.lang}>
      <ExamTopBar
        exam={exam}
        UI={UI}
        isEn={isEn}
        hasPdfs={hasPdfs}
        isSplitView={isSplitView}
        showExamPane={showExamPane}
        showSolPane={showSolPane}
        onToggleSplitView={handleToggleSplitView}
        onToggleExamPane={() => setShowExamPane((v) => !v)}
        onToggleSolPane={() =>
          setShowSolPane((v) => {
            if (!v) setSolLoaded(true);
            return !v;
          })
        }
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
          onOpenResetDialog={() => setResetDialogOpen(true)}
        />
      ) : (
        /* FULL QUESTION MODE */
        <>
          <div
            data-awaiting-view={hasPdfs && !viewChosen ? "" : undefined}
            className="mx-auto flex max-w-[1080px] items-start gap-14 px-4 pb-28 pt-8 sm:px-8 sm:pt-12"
          >
            <main id="main-content" className="mx-auto w-full min-w-0 max-w-[740px] flex-1 xl:mx-0">
              <header className="mb-8">
                <h1 className="display text-3xl sm:text-4xl">{exam.title}</h1>
                {metaParts.length > 0 && (
                  <p className="mt-3 flex flex-wrap gap-x-5 text-muted-foreground">
                    {metaParts.map((part) => (
                      <span key={part}>{part}</span>
                    ))}
                  </p>
                )}
                {exam.instructionsHtml && (
                  <RichContent html={exam.instructionsHtml} className="mt-4 max-w-[65ch]" />
                )}
                {exam.isArchived && !hasPdfs && (
                  <p className="mt-4 font-semibold">{UI.archivedBanner}</p>
                )}
              </header>

              {graded && (
                <section aria-label={UI.scoreLabel} className="mb-4 border-t-2 border-foreground pt-4">
                  <p role="status" className="display tnum text-7xl leading-none tracking-[-0.03em] sm:text-8xl">
                    <PopIn className="inline-block origin-bottom-left">
                      {formatPts(summary.earnedTotal, isDecimal)}
                      <span className="text-4xl text-muted-foreground sm:text-5xl">
                        /{formatPts(summary.maxTotal, isDecimal)}
                      </span>
                    </PopIn>
                  </p>
                  {exam.mode === "mtf" && (
                    <p className="tnum mt-3">
                      {UI.correctLabel} {summary.correctStmtsTotal} {UI.of}{" "}
                      {summary.totalStmts} {UI.itemUnit}
                    </p>
                  )}
                </section>
              )}

              <ReviewToolbar
                graded={graded}
                summary={summary}
                flaggedCount={flaggedCount}
                isDecimal={isDecimal}
                isMixed={exam.mode === "mixed"}
                isEn={isEn}
                reviewFilter={reviewFilter}
                onFilterChange={setReviewFilter}
                onUnlockEdit={handleUnlockEdit}
                onRetryMissed={handleRetryMissed}
                allSolutionsOpen={allSolutionsOpen}
                onToggleAllSolutions={handleToggleAllSolutions}
                UI={UI}
              />

              {pager}

              {visiblePart1.length === 0 && visiblePart2.length === 0 ? (
                <div className="border-t border-border py-10">
                  <p className="mb-4">{UI.emptyFilter}</p>
                  <Button type="button" variant="outline" onClick={() => setReviewFilter("all")}>
                    {UI.showAllQuestions}
                  </Button>
                </div>
              ) : (
                <>
                  {exam.mode === "mixed" && visiblePart1.length > 0 && (
                    <PartHeading title={exam.part1Title || "Part 1"} meta={exam.part1Meta} />
                  )}
                  {visiblePart1.map((q) => {
                    const flagKey = `p1_${q.num}`;
                    return (
                      <Part1Card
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

                  {exam.mode === "mixed" && visiblePart2.length > 0 && (
                    <>
                      <PartHeading title={exam.part2Title || "Part 2"} meta={exam.part2Meta} />
                      {visiblePart2.map((p) => {
                        const flagKey = `p2_${p.id}`;
                        return (
                          <Part2Card
                            key={p.id}
                            p={p}
                            answers={answers}
                            answerSig={getPart2AnswerSig(p, answers)}
                            flagKey={flagKey}
                            flagged={Boolean(flags[flagKey])}
                            graded={graded}
                            reviewLocked={reviewLocked}
                            isEn={isEn}
                            isDecimal={isDecimal}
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
                    </>
                  )}
                  {pager}
                </>
              )}
            </main>

            <aside
              aria-label={UI.jumpGrid}
              className="sticky top-14 hidden max-h-[calc(100vh-128px)] w-[232px] shrink-0 overflow-y-auto px-1 py-8 xl:block"
            >
              <QuestionNavigator {...navigatorProps} variant="rail" />
            </aside>
          </div>

          <footer
            data-awaiting-view={hasPdfs && !viewChosen ? "" : undefined}
            className="fixed inset-x-0 bottom-0 z-30 bg-background"
          >
            <Progress
              value={progressRatio * 100}
              aria-label={UI.answered}
              className="h-1 w-full"
            />
            <div className="mx-auto flex h-16 max-w-[1080px] items-center justify-between gap-3 px-4 sm:px-8">
              <div className="flex min-w-0 items-center gap-3 max-sm:gap-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setNavDialogOpen(true)}
                  aria-label={`${UI.jumpGrid}, ${UI.answered} ${summary.doneItems} ${UI.of} ${summary.totalItems}`}
                  className="tnum px-3 xl:hidden"
                >
                  <LayoutGrid className="max-[400px]:hidden" aria-hidden="true" />
                  {summary.doneItems}/{summary.totalItems}
                </Button>
                <span className="tnum hidden text-sm xl:inline">
                  {UI.answered} <b>{summary.doneItems}</b> {UI.of} {summary.totalItems}{" "}
                  {exam.mode === "mtf" ? UI.itemUnit : UI.questionUnit}
                </span>
                {flaggedCount > 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-pressed={reviewFilter === "flagged"}
                    aria-label={`${UI.flaggedFilter} ${flaggedCount}`}
                    onClick={() =>
                      setReviewFilter((prev) => (prev === "flagged" ? "all" : "flagged"))
                    }
                    className="tnum max-sm:px-1.5"
                  >
                    <Flag className="fill-current" aria-hidden="true" />
                    {flaggedCount}
                  </Button>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {reviewLocked ? (
                  <>
                    <Button
                      type="button"
                      variant={missedCount > 0 ? "ghost" : "outline"}
                      className="max-sm:px-2"
                      onClick={handleUnlockEdit}
                    >
                      {UI.editAnswers}
                    </Button>
                    {missedCount > 0 && (
                      <Button type="button" onClick={handleRetryMissed}>
                        {UI.retryMissed}
                      </Button>
                    )}
                  </>
                ) : (
                  <>
                    <Button
                      type="button"
                      variant="ghost"
                      className="max-sm:px-2"
                      onClick={() => setResetDialogOpen(true)}
                    >
                      {UI.reset}
                    </Button>
                    <Button type="button" onClick={() => handleGrade(true)}>
                      {UI.check}
                    </Button>
                  </>
                )}
              </div>
            </div>
          </footer>

          <Mounted when={navDialogOpen}>
            <NavigatorDialog
              open={navDialogOpen}
              onOpenChange={setNavDialogOpen}
              {...navigatorProps}
            />
          </Mounted>
        </>
      )}

      <Mounted when={resetDialogOpen}>
        <ResetDialog
          open={resetDialogOpen}
          onOpenChange={setResetDialogOpen}
          onConfirm={executeReset}
          UI={UI}
        />
      </Mounted>
    </div>
  );
}

/** Renders nothing until first needed, then stays so closing can animate */
function Mounted({ when, children }: { when: boolean; children: React.ReactNode }) {
  const [mounted, setMounted] = useState(when);
  if (when && !mounted) setMounted(true);
  return mounted ? children : null;
}

function PartHeading({ title, meta }: { title: string; meta?: string | null }) {
  return (
    <div className="mt-10 flex flex-wrap items-baseline justify-between gap-x-4 border-t-2 border-foreground pb-3 pt-3 first:mt-0">
      <h2 className="display text-2xl">{title}</h2>
      {meta && <span className="text-sm text-muted-foreground">{meta}</span>}
    </div>
  );
}
