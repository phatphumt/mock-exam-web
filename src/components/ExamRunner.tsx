"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  Archive,
  ArrowLeft,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Columns2,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Grid2x2,
  List,
  RotateCcw,
} from "lucide-react";
import type { ExamDetail, Part1Question, Part2Problem } from "@/lib/types";
import {
  checkPart2Field,
  evaluateExam,
  formatPts,
  getChoiceLabels,
  getIboTable,
  getMcqAnswer,
  getQuestionMaxPts,
  isDecimalScaleExam,
  type AnswerMap,
} from "@/lib/grading";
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

interface ExamRunnerProps {
  exam: ExamDetail;
}

const DEFAULT_PAGE_SIZE = 25;

const SUP_MAP: Record<string, string> = {
  "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴",
  "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹",
  "-": "⁻", "+": "⁺", "T": "ᵀ", "n": "ⁿ",
};

const SUB_MAP: Record<string, string> = {
  "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄",
  "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉",
};

function formatSelectOption(opt: string): string {
  return opt
    .replace(/\^\{?(-?[0-9Tn]+)\}?/g, (_, s: string) =>
      s.split("").map((ch) => SUP_MAP[ch] || ch).join("")
    )
    .replace(/_\{?([0-9]+)\}?/g, (_, s: string) =>
      s.split("").map((ch) => SUB_MAP[ch] || ch).join("")
    );
}

export function ExamRunner({ exam }: ExamRunnerProps) {
  const isEn = exam.lang === "en";
  const isDecimal = useMemo(() => isDecimalScaleExam(exam), [exam]);
  const iboTable = useMemo(() => getIboTable(exam), [exam]);
  const hasPdfs =
    !exam.isArchived && Boolean(exam.examPdfUrl || exam.solutionsPdfUrl);

  const UI = useMemo(
    () =>
      isEn
        ? {
            back: "Archive",
            examPdf: "Exam PDF",
            solPdf: "Solutions PDF",
            check: "Check answers",
            reset: "Reset",
            showAllSol: "Show all solutions",
            hideAllSol: "Hide all solutions",
            hideResults: "Hide results",
            showSol: "View solution",
            hideSol: "Hide solution",
            confirmReset: "Clear all saved answers?",
            ptsUnit: "pts",
            answered: "Answered",
            scoreLabel: "Total score",
            correctLabel: "Correct",
            partialLabel: "Partial",
            wrongLabel: "Incorrect",
            unansweredLabel: "Unanswered",
            keyPrefix: "Key",
            splitShowExam: "Show exam",
            splitHideExam: "Hide exam",
            splitShowSol: "Solutions PDF",
            splitHideSol: "Hide solutions",
            toFullMode: "Full questions",
            toSplitMode: "PDF split",
            splitExamHead: "Exam PDF",
            splitSolHead: "Worked solutions PDF",
            splitCheckerHead: "Answer sheet",
            newTab: "Open tab",
            omrInProgress: "In progress",
            omrReady: "Ready to check",
            allPages: "All",
            prev: "Prev",
            next: "Next",
            jumpGrid: "Question map",
            of: "of",
            archivedBanner:
              "Archived mock · Live web version only (PDF files were permanently deleted)",
          }
        : {
            back: "คลังข้อสอบ",
            examPdf: "ข้อสอบ PDF",
            solPdf: "เฉลย PDF",
            check: "ตรวจคำตอบ",
            reset: "ล้างคำตอบ",
            showAllSol: "แสดงเฉลยทุกข้อ",
            hideAllSol: "ซ่อนเฉลยทุกข้อ",
            hideResults: "ซ่อนผลตรวจ",
            showSol: "ดูคำอธิบายเฉลย",
            hideSol: "ซ่อนคำอธิบายเฉลย",
            confirmReset: "ต้องการล้างคำตอบทั้งหมดหรือไม่?",
            ptsUnit: "คะแนน",
            answered: "ตอบแล้ว",
            scoreLabel: "คะแนนรวม",
            correctLabel: "ถูกต้อง",
            partialLabel: "ได้บางส่วน",
            wrongLabel: "ผิด",
            unansweredLabel: "ไม่ได้ตอบ",
            keyPrefix: "เฉลย",
            splitShowExam: "แสดงข้อสอบ",
            splitHideExam: "ซ่อนข้อสอบ",
            splitShowSol: "เฉลย PDF",
            splitHideSol: "ซ่อนเฉลย",
            toFullMode: "โหมดคำถามเต็ม",
            toSplitMode: "โหมดแบ่งหน้าจอ PDF",
            splitExamHead: "ข้อสอบ PDF",
            splitSolHead: "เฉลยละเอียด PDF",
            splitCheckerHead: "กระดาษคำตอบ",
            newTab: "เปิดแท็บใหม่",
            omrInProgress: "กำลังทำข้อสอบ",
            omrReady: "ตอบครบแล้ว พร้อมตรวจ",
            allPages: "ทั้งหมด",
            prev: "ก่อนหน้า",
            next: "ถัดไป",
            jumpGrid: "สารบัญข้อ",
            of: "จาก",
            archivedBanner:
              "ข้อสอบในคลังเก็บ · ทำบนเว็บเท่านั้น (ไฟล์ PDF ถูกลบถาวรแล้ว)",
          },
    [isEn]
  );

  const [answers, setAnswers] = useState<AnswerMap>({});
  const [hydrated, setHydrated] = useState(false);
  const [graded, setGraded] = useState(false);
  const [gradeCount, setGradeCount] = useState(0);
  const [openSolutions, setOpenSolutions] = useState<Record<string, boolean>>({});
  const [allSolutionsOpen, setAllSolutionsOpen] = useState(false);

  // Pagination + Jump Grid for large exams (> 40 Part 1 questions)
  const usePagination = exam.questions.length > 40;
  const [pageSize, setPageSize] = useState<number>(
    usePagination ? DEFAULT_PAGE_SIZE : 0
  );
  const [currentPage, setCurrentPage] = useState(1);
  const [jumpGridOpen, setJumpGridOpen] = useState(false);
  const pendingScrollQ = useRef<number | null>(null);

  // PC Split View state
  const [isSplitView, setIsSplitView] = useState(false);
  const [showExamPane, setShowExamPane] = useState(true);
  const [showSolPane, setShowSolPane] = useState(false);
  const [solLoaded, setSolLoaded] = useState(false);
  const [checkerWidth, setCheckerWidth] = useState(400);
  const draggingRef = useRef(false);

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
    setHydrated(true);
    if (hasPdfs && window.innerWidth >= 1024) {
      setIsSplitView(true);
    }
  }, [exam.storageKey, hasPdfs]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(exam.storageKey, JSON.stringify(answers));
    } catch {
      // ignore quota errors
    }
  }, [answers, hydrated, exam.storageKey]);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!draggingRef.current) return;
      const w = Math.min(
        Math.max(window.innerWidth - e.clientX, 320),
        window.innerWidth * 0.58
      );
      setCheckerWidth(Math.round(w));
    };
    const onUp = () => {
      draggingRef.current = false;
      document.body.style.userSelect = "";
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, []);

  useEffect(() => {
    if (pendingScrollQ.current == null) return;
    const targetNum = pendingScrollQ.current;
    pendingScrollQ.current = null;
    requestAnimationFrame(() => {
      const el = document.getElementById(`q-card-${targetNum}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  }, [currentPage, pageSize]);

  const summary = useMemo(() => evaluateExam(exam, answers), [exam, answers]);

  const totalPages = useMemo(() => {
    if (pageSize <= 0) return 1;
    return Math.max(1, Math.ceil(exam.questions.length / pageSize));
  }, [exam.questions.length, pageSize]);

  const visiblePart1 = useMemo(() => {
    if (pageSize <= 0) return exam.questions;
    const start = (currentPage - 1) * pageSize;
    return exam.questions.slice(start, start + pageSize);
  }, [exam.questions, pageSize, currentPage]);

  const rangeStart = pageSize <= 0 ? 1 : (currentPage - 1) * pageSize + 1;
  const rangeEnd =
    pageSize <= 0
      ? exam.questions.length
      : Math.min(exam.questions.length, currentPage * pageSize);

  const jumpToQuestion = useCallback(
    (index: number, num: number) => {
      if (pageSize > 0) {
        const targetPage = Math.floor(index / pageSize) + 1;
        if (targetPage !== currentPage) {
          pendingScrollQ.current = num;
          setCurrentPage(targetPage);
          setJumpGridOpen(false);
          return;
        }
      }
      setJumpGridOpen(false);
      const el = document.getElementById(`q-card-${num}`);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    },
    [pageSize, currentPage]
  );

  const toggleMcq = useCallback((num: number, val: string | number) => {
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
  }, []);

  const toggleMtf = useCallback((num: number, label: string, val: "T" | "F") => {
    const key = `${num}_${label}`;
    setAnswers((prev) => {
      const next = { ...prev };
      if (prev[key] === val) delete next[key];
      else next[key] = val;
      return next;
    });
  }, []);

  const setPart2Val = useCallback((fieldId: string, val: string) => {
    setAnswers((prev) => ({ ...prev, [fieldId]: val }));
  }, []);

  const handleGrade = useCallback(
    (scrollTop: boolean) => {
      setGraded(true);
      setGradeCount((c) => c + 1);
      if (scrollTop && !isSplitView) {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    },
    [isSplitView]
  );

  const handleHideResults = useCallback(() => {
    setGraded(false);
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

  const handleReset = useCallback(() => {
    if (!window.confirm(UI.confirmReset)) return;
    setAnswers({});
    setGraded(false);
    setAllSolutionsOpen(false);
    setOpenSolutions({});
    try {
      localStorage.removeItem(exam.storageKey);
    } catch {
      // ignore
    }
  }, [UI.confirmReset, exam.storageKey]);

  const progressRatio =
    summary.totalItems > 0
      ? Math.min(1, summary.doneItems / summary.totalItems)
      : 0;
  const scoreRatio =
    summary.maxTotal > 0 ? summary.earnedTotal / summary.maxTotal : 0;
  const isHighScore = scoreRatio >= 0.75;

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
      {/* Sticky Top Bar (56px height) */}
      <header className="sticky top-0 z-30 h-14 border-b border-[var(--hairline)] bg-[var(--paper)]/95 backdrop-blur-sm">
        <div
          className={`mx-auto flex h-full items-center justify-between gap-4 px-4 sm:px-6 ${
            isSplitView ? "max-w-none" : "max-w-[768px]"
          }`}
        >
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/"
              className="group inline-flex h-8 shrink-0 items-center gap-2 rounded-md px-2 text-sm text-[var(--secondary)] no-underline transition-colors duration-150 hover:bg-[var(--surface)] hover:text-[var(--ink)]"
            >
              <ArrowLeft
                className="h-4 w-4 text-[var(--muted)] transition-transform duration-150 group-hover:-translate-x-0.5"
                strokeWidth={1.5}
              />
              <span>{UI.back}</span>
            </Link>
            {isSplitView && (
              <span className="truncate border-l border-[var(--hairline)] pl-3 text-sm font-medium text-[var(--ink)]">
                {exam.title}
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {isSplitView && hasPdfs && (
              <>
                {exam.examPdfUrl && (
                  <button
                    type="button"
                    onClick={() => setShowExamPane((v) => !v)}
                    className={`hidden h-8 cursor-pointer items-center gap-2 rounded-md border px-3 text-xs font-medium transition-colors duration-150 lg:inline-flex ${
                      showExamPane
                        ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                        : "border-[var(--border)] bg-[var(--paper)] text-[var(--secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]"
                    }`}
                  >
                    <FileText className="h-4 w-4" strokeWidth={1.5} />
                    <span>{showExamPane ? UI.splitHideExam : UI.splitShowExam}</span>
                  </button>
                )}
                {exam.solutionsPdfUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowSolPane((v) => {
                        if (!v) setSolLoaded(true);
                        return !v;
                      });
                    }}
                    className={`hidden h-8 cursor-pointer items-center gap-2 rounded-md border px-3 text-xs font-medium transition-colors duration-150 lg:inline-flex ${
                      showSolPane
                        ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                        : "border-[var(--border)] bg-[var(--paper)] text-[var(--secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]"
                    }`}
                  >
                    <BookOpen className="h-4 w-4" strokeWidth={1.5} />
                    <span>{showSolPane ? UI.splitHideSol : UI.splitShowSol}</span>
                  </button>
                )}
              </>
            )}

            {hasPdfs && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                transition={SPRING_SNAPPY}
                onClick={() => setIsSplitView((v) => !v)}
                className="hidden h-8 cursor-pointer items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--paper)] px-3 text-xs font-medium text-[var(--secondary)] transition-colors duration-150 hover:border-[var(--accent)] hover:text-[var(--accent)] lg:inline-flex"
              >
                {isSplitView ? (
                  <List className="h-4 w-4" strokeWidth={1.5} />
                ) : (
                  <Columns2 className="h-4 w-4" strokeWidth={1.5} />
                )}
                <span>{isSplitView ? UI.toFullMode : UI.toSplitMode}</span>
              </motion.button>
            )}

            {!isSplitView && hasPdfs && exam.examPdfUrl && (
              <a
                href={exam.examPdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-2 rounded-md px-2 text-xs text-[var(--secondary)] no-underline transition-colors duration-150 hover:bg-[var(--surface)] hover:text-[var(--ink)]"
              >
                <FileText className="h-4 w-4 text-[var(--muted)]" strokeWidth={1.5} />
                <span className="hidden sm:inline">{UI.examPdf}</span>
              </a>
            )}
            {!isSplitView && hasPdfs && exam.solutionsPdfUrl && (
              <a
                href={exam.solutionsPdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-2 rounded-md px-2 text-xs text-[var(--secondary)] no-underline transition-colors duration-150 hover:bg-[var(--surface)] hover:text-[var(--ink)]"
              >
                <BookOpen className="h-4 w-4 text-[var(--muted)]" strokeWidth={1.5} />
                <span className="hidden sm:inline">{UI.solPdf}</span>
              </a>
            )}
          </div>
        </div>
      </header>

      {/* PC SPLIT WORKSPACE */}
      {isSplitView && hasPdfs ? (
        <div className="flex h-[calc(100vh-56px)] w-full overflow-hidden">
          {showExamPane && exam.examPdfUrl && (
            <section className="flex min-w-0 flex-1 flex-col border-r border-[var(--hairline)] bg-[#525659]">
              <div className="flex h-10 items-center justify-between border-b border-[var(--hairline)] bg-[var(--surface-subtle)] px-4 text-xs font-medium text-[var(--secondary)]">
                <span>{UI.splitExamHead}</span>
                <a
                  href={exam.examPdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[var(--accent)] no-underline hover:underline"
                >
                  <span>{UI.newTab}</span>
                  <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
                </a>
              </div>
              <iframe
                src={`${exam.examPdfUrl}#view=FitH`}
                className="h-full w-full flex-1 border-0"
                title="Exam PDF"
              />
            </section>
          )}

          {showSolPane && exam.solutionsPdfUrl && (
            <section className="flex min-w-0 flex-1 flex-col border-r border-[var(--hairline)] bg-[#525659]">
              <div className="flex h-10 items-center justify-between border-b border-[var(--hairline)] bg-[var(--surface-subtle)] px-4 text-xs font-medium text-[var(--secondary)]">
                <span>{UI.splitSolHead}</span>
                <a
                  href={exam.solutionsPdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[var(--accent)] no-underline hover:underline"
                >
                  <span>{UI.newTab}</span>
                  <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
                </a>
              </div>
              {solLoaded && (
                <iframe
                  src={`${exam.solutionsPdfUrl}#view=FitH`}
                  className="h-full w-full flex-1 border-0"
                  title="Solutions PDF"
                />
              )}
            </section>
          )}

          {/* Drag Resizer */}
          <div
            role="separator"
            aria-orientation="vertical"
            onMouseDown={() => {
              draggingRef.current = true;
              document.body.style.userSelect = "none";
            }}
            className="w-1 shrink-0 cursor-col-resize bg-[var(--hairline)] transition-colors duration-150 hover:bg-[var(--accent)]"
          />

          {/* Compact OMR Answer Sheet Pane */}
          <aside
            style={{ width: `${checkerWidth}px` }}
            className="flex shrink-0 flex-col bg-[var(--paper)]"
          >
            <div className="flex h-10 items-center justify-between border-b border-[var(--hairline)] bg-[var(--surface-subtle)] px-4 text-xs font-medium text-[var(--secondary)]">
              <span>{UI.splitCheckerHead}</span>
              <span className="font-mono-tabular text-[var(--ink)]">
                {summary.doneItems} / {summary.totalItems}
              </span>
            </div>

            <div className="border-b border-[var(--hairline)] bg-[var(--paper)] px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs text-[var(--muted)]">
                    {graded
                      ? exam.mode === "mtf"
                        ? `${UI.correctLabel} ${summary.correctStmtsTotal} / ${summary.totalStmts}`
                        : `${UI.correctLabel} ${summary.fullQCount} / ${exam.questions.length}`
                      : summary.doneItems === summary.totalItems
                        ? UI.omrReady
                        : UI.omrInProgress}
                  </div>
                  <div className="font-mono-tabular text-lg font-medium text-[var(--ink)]">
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
                <div className="flex items-center gap-2">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.92 }}
                    transition={SPRING_SNAPPY}
                    onClick={handleReset}
                    aria-label={UI.reset}
                    title={UI.reset}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-[var(--border)] bg-[var(--paper)] text-[var(--secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--ink)]"
                  >
                    <RotateCcw className="h-4 w-4" strokeWidth={1.5} />
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    transition={SPRING_SNAPPY}
                    onClick={() =>
                      graded ? handleHideResults() : handleGrade(false)
                    }
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md bg-[var(--ink)] px-3 text-xs font-medium text-white transition-colors duration-150 hover:bg-[var(--accent)]"
                  >
                    <Check className="h-4 w-4" strokeWidth={1.5} />
                    <span>{graded ? UI.hideResults : UI.check}</span>
                  </motion.button>
                </div>
              </div>
              {exam.mode === "mtf" && (
                <div className="font-mono-tabular mt-2 text-[11px] text-[var(--muted)]">
                  {isEn ? "IBO" : "เกณฑ์ IBO"}: 4/4=
                  {formatPts(iboTable[4] ?? 10, isDecimal)} · 3/4=
                  {formatPts(iboTable[3] ?? 6, isDecimal)} · 2/4=
                  {formatPts(iboTable[2] ?? 2, isDecimal)} · 0-1/4=
                  {formatPts(iboTable[0] ?? 0, isDecimal)}
                </div>
              )}
            </div>

            <div className="flex-1 divide-y divide-[var(--hairline)] overflow-y-auto px-4">
              {exam.mode === "mtf" ? (
                exam.questions.map((q) => {
                  const stmts = q.stmts || [];
                  let qCorrect = 0;
                  stmts.forEach((s) => {
                    if (answers[`${q.num}_${s.label}`] === s.key) qCorrect++;
                  });
                  const qPts = iboTable[qCorrect] ?? 0;
                  const qMax = getQuestionMaxPts(exam, q);
                  return (
                    <div key={q.id} className="py-3">
                      <div className="mb-2 flex items-center justify-between text-xs">
                        <span className="font-mono-tabular font-medium text-[var(--ink)]">
                          {String(q.num).padStart(2, "0")}
                        </span>
                        <span
                          className={`font-mono-tabular ${
                            !graded
                              ? "text-[var(--muted)]"
                              : qCorrect === stmts.length
                                ? "text-[var(--ok)]"
                                : qPts > 0
                                  ? "text-[var(--warn)]"
                                  : "text-[var(--err)]"
                          }`}
                        >
                          {graded
                            ? `+${formatPts(qPts, isDecimal)} (${qCorrect}/${stmts.length})`
                            : `${formatPts(qMax, isDecimal)} ${UI.ptsUnit}`}
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-2">
                        {stmts.map((s) => {
                          const chosen = answers[`${q.num}_${s.label}`];
                          const isOk = chosen === s.key;
                          return (
                            <div
                              key={s.label}
                              className={`rounded-md border p-1 text-center ${
                                !graded
                                  ? "border-[var(--hairline)] bg-[var(--surface-subtle)]"
                                  : isOk
                                    ? "border-[var(--ok-border)] bg-[var(--ok-bg)]"
                                    : "border-[var(--err-border)] bg-[var(--err-bg)]"
                              }`}
                            >
                              <div className="font-mono-tabular mb-1 text-[11px] font-medium text-[var(--muted)]">
                                {s.label}
                              </div>
                              <div className="flex gap-1">
                                {(["T", "F"] as const).map((opt) => (
                                  <motion.button
                                    key={opt}
                                    type="button"
                                    whileTap={{ scale: 0.9 }}
                                    transition={SPRING_SNAPPY}
                                    onClick={() => toggleMtf(q.num, s.label, opt)}
                                    className={`font-mono-tabular flex-1 cursor-pointer rounded border py-0.5 text-[11px] font-medium transition-colors duration-150 ${
                                      chosen === opt
                                        ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                                        : "border-[var(--border)] bg-[var(--paper)] text-[var(--ink)]"
                                    }`}
                                  >
                                    {opt}
                                  </motion.button>
                                ))}
                              </div>
                              {graded && (
                                <div className="font-mono-tabular mt-1 text-[10px] text-[var(--secondary)]">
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
                    </div>
                  );
                })
              ) : (
                <>
                  {exam.questions.map((q) => {
                    const labels = getChoiceLabels(exam, q);
                    const picked = getMcqAnswer(answers, q.num);
                    const isOk = String(picked) === String(q.answer);
                    const qPts = getQuestionMaxPts(exam, q);
                    return (
                      <div key={q.id} className="py-3">
                        <div className="mb-2 flex items-center justify-between text-xs">
                          <span className="font-mono-tabular font-medium text-[var(--ink)]">
                            {String(q.num).padStart(2, "0")}
                          </span>
                          <span
                            className={`font-mono-tabular ${
                              !graded
                                ? "text-[var(--muted)]"
                                : isOk
                                  ? "text-[var(--ok)]"
                                  : "text-[var(--err)]"
                            }`}
                          >
                            {graded
                              ? isOk
                                ? `+${formatPts(qPts, isDecimal)}`
                                : `${UI.keyPrefix}: ${q.answer}`
                              : `${formatPts(qPts, isDecimal)} ${UI.ptsUnit}`}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {labels.map((val) => {
                            const selected = String(picked) === String(val);
                            const isAns = String(val) === String(q.answer);
                            let cls =
                              "border-[var(--border)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--accent)]";
                            if (graded && isAns) {
                              cls =
                                "border-[var(--ok)] bg-[var(--ok-bg)] text-[var(--ok)]";
                            } else if (graded && selected && !isAns) {
                              cls =
                                "border-[var(--err)] bg-[var(--err-bg)] text-[var(--err)]";
                            } else if (selected) {
                              cls =
                                "border-[var(--accent)] bg-[var(--accent)] text-white";
                            }
                            return (
                              <motion.button
                                key={String(val)}
                                type="button"
                                whileTap={{ scale: 0.92 }}
                                transition={SPRING_SNAPPY}
                                onClick={() => toggleMcq(q.num, val)}
                                className={`font-mono-tabular h-8 min-w-[36px] flex-1 cursor-pointer rounded-md border text-xs font-medium transition-colors duration-150 ${cls}`}
                              >
                                {val}
                              </motion.button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}

                  {exam.mode === "mixed" &&
                    exam.part2.map((p) => {
                      let pEarned = 0;
                      p.fields.forEach((f) => {
                        if (checkPart2Field(f, answers[f.id])) pEarned += f.pts;
                      });
                      return (
                        <div key={p.id} className="py-3">
                          <div className="mb-2 flex items-center justify-between text-xs">
                            <span className="font-medium text-[var(--ink)]">
                              {p.title}
                            </span>
                            <span className="font-mono-tabular text-[var(--muted)]">
                              {graded
                                ? `${pEarned} / ${p.totalPts}`
                                : `${p.totalPts} ${UI.ptsUnit}`}
                            </span>
                          </div>
                          <div className="space-y-2">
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
                                    className="font-medium text-[var(--secondary)]"
                                  />
                                  <input
                                    type="text"
                                    value={String(answers[f.id] ?? "")}
                                    onChange={(e) =>
                                      setPart2Val(f.id, e.target.value)
                                    }
                                    className={`font-mono-tabular h-8 w-28 rounded-md border px-2 text-xs outline-none transition-colors duration-150 focus:border-[var(--accent)] ${
                                      !graded
                                        ? "border-[var(--border)] bg-[var(--paper)]"
                                        : ok
                                          ? "border-[var(--ok)] bg-[var(--ok-bg)]"
                                          : "border-[var(--err)] bg-[var(--err-bg)]"
                                    }`}
                                  />
                                  {f.unit && (
                                    <span className="text-[var(--muted)]">
                                      {f.unit}
                                    </span>
                                  )}
                                  {graded && !ok && (
                                    <span className="font-mono-tabular font-medium text-[var(--err)]">
                                      {UI.keyPrefix}:{" "}
                                      {f.displayAnswer || f.display || f.expected}
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                </>
              )}
            </div>
          </aside>
        </div>
      ) : (
        /* FULL QUESTION MODE */
        <>
          <main className="mx-auto max-w-[768px] px-4 pb-28 pt-6 sm:px-6 sm:pt-8">
            {/* Exam Header Sheet */}
            <motion.section
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, ease: EASE_OUT }}
              className="mb-6 rounded-xl border border-[var(--hairline)] bg-[var(--paper)] p-6 shadow-[var(--shadow-sm)]"
            >
              {exam.isArchived && (
                <div className="mb-3 flex items-center gap-2 rounded-lg border border-[var(--hairline)] bg-[var(--surface-subtle)] px-3 py-2 text-xs font-medium text-[var(--secondary)]">
                  <Archive className="h-4 w-4 shrink-0 text-[var(--muted)]" strokeWidth={1.5} />
                  <span>{UI.archivedBanner}</span>
                </div>
              )}

              <h1 className="m-0 mb-2 text-2xl font-medium leading-snug tracking-[-0.015em] text-[var(--ink)]">
                {exam.title}
              </h1>
              {metaParts.length > 0 && (
                <div className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--secondary)]">
                  {metaParts.map((part, i) => (
                    <React.Fragment key={i}>
                      {i > 0 && (
                        <span aria-hidden="true" className="text-[var(--muted)]">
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
                  className="border-t border-[var(--hairline)] pt-3 text-sm text-[var(--secondary)]"
                />
              )}
            </motion.section>

            {/* Animated Score Banner (revealed after grading) */}
            <AnimatePresence>
              {graded && (
                <motion.section
                  key={`score-${gradeCount}`}
                  initial={{ opacity: 0, y: -12, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.98 }}
                  transition={SPRING_EXPRESSIVE}
                  className="relative mb-6 overflow-visible rounded-xl border border-[var(--accent)]/30 bg-[var(--accent-soft)] p-6"
                >
                  <CelebrationBurst active={isHighScore} />
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <AnimatedScoreRing
                        ratio={scoreRatio}
                        isHigh={isHighScore}
                      />
                      <div>
                        <div className="text-xs font-medium text-[var(--accent)]">
                          {UI.scoreLabel}
                        </div>
                        <div className="font-mono-tabular text-2xl font-medium text-[var(--ink)]">
                          <AnimatedNumber
                            value={summary.earnedTotal}
                            isDecimal={isDecimal}
                          />{" "}
                          / {formatPts(summary.maxTotal, isDecimal)}
                        </div>
                        <div className="mt-0.5 text-sm text-[var(--secondary)]">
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
                    <div className="flex flex-wrap gap-2">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        transition={SPRING_SNAPPY}
                        onClick={handleToggleAllSolutions}
                        className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-[var(--accent)] bg-[var(--paper)] px-3 text-xs font-medium text-[var(--accent)] transition-colors duration-150 hover:bg-[var(--accent)] hover:text-white"
                      >
                        {allSolutionsOpen ? (
                          <EyeOff className="h-4 w-4" strokeWidth={1.5} />
                        ) : (
                          <Eye className="h-4 w-4" strokeWidth={1.5} />
                        )}
                        <span>
                          {allSolutionsOpen ? UI.hideAllSol : UI.showAllSol}
                        </span>
                      </motion.button>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        transition={SPRING_SNAPPY}
                        onClick={handleHideResults}
                        className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-[var(--border)] bg-[var(--paper)] px-3 text-xs font-medium text-[var(--secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--ink)]"
                      >
                        {UI.hideResults}
                      </motion.button>
                    </div>
                  </div>
                </motion.section>
              )}
            </AnimatePresence>

            {/* Pagination Strip + Collapsible Question Jump Grid */}
            {usePagination && (
              <section className="mb-6 overflow-hidden rounded-xl border border-[var(--hairline)] bg-[var(--paper)] shadow-[var(--shadow-sm)]">
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular text-xs font-medium text-[var(--ink)]">
                      {rangeStart}–{rangeEnd} {UI.of} {exam.questions.length}
                    </span>
                    <div className="ml-1 inline-flex items-center gap-1">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.92 }}
                        transition={SPRING_SNAPPY}
                        aria-label={UI.prev}
                        disabled={currentPage <= 1 || pageSize <= 0}
                        onClick={() => {
                          setCurrentPage((p) => Math.max(1, p - 1));
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-[var(--border)] bg-[var(--paper)] text-[var(--secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--ink)] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
                      </motion.button>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.92 }}
                        transition={SPRING_SNAPPY}
                        aria-label={UI.next}
                        disabled={currentPage >= totalPages || pageSize <= 0}
                        onClick={() => {
                          setCurrentPage((p) => Math.min(totalPages, p + 1));
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-[var(--border)] bg-[var(--paper)] text-[var(--secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--ink)] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
                      </motion.button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      transition={SPRING_SNAPPY}
                      onClick={() => setJumpGridOpen((v) => !v)}
                      className={`inline-flex h-8 cursor-pointer items-center gap-2 rounded-md border px-3 text-xs font-medium transition-colors duration-150 ${
                        jumpGridOpen
                          ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                          : "border-[var(--border)] bg-[var(--paper)] text-[var(--secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]"
                      }`}
                    >
                      <Grid2x2 className="h-4 w-4" strokeWidth={1.5} />
                      <span>{UI.jumpGrid}</span>
                    </motion.button>

                    <div
                      role="group"
                      aria-label="Questions per page"
                      className="inline-flex items-center gap-1 rounded-lg bg-[var(--surface)] p-1"
                    >
                      {[25, 50, 0].map((sz) => {
                        const active = pageSize === sz;
                        return (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => {
                              setPageSize(sz);
                              setCurrentPage(1);
                            }}
                            className={`font-mono-tabular relative h-6 cursor-pointer rounded px-2 text-xs font-medium transition-colors duration-150 ${
                              active
                                ? "text-[var(--ink)]"
                                : "text-[var(--secondary)] hover:text-[var(--ink)]"
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId="pagesize-indicator"
                                transition={SPRING_SNAPPY}
                                className="absolute inset-0 rounded bg-[var(--paper)] shadow-[var(--shadow-sm)]"
                              />
                            )}
                            <span className="relative z-10">
                              {sz === 0 ? UI.allPages : sz}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <AnimatedAccordion open={jumpGridOpen}>
                  <div className="border-t border-[var(--hairline)] bg-[var(--surface-subtle)] p-4">
                    <div className="grid grid-cols-8 gap-1.5 sm:grid-cols-12">
                      {exam.questions.map((q, idx) => {
                        let cellCls =
                          "border-[var(--border)] bg-[var(--paper)] text-[var(--secondary)] hover:border-[var(--accent)] hover:text-[var(--ink)]";

                        if (exam.mode === "mtf") {
                          const stmts = q.stmts || [];
                          const answeredCount = stmts.filter((s) =>
                            Boolean(answers[`${q.num}_${s.label}`])
                          ).length;
                          if (graded) {
                            const okCount = stmts.filter(
                              (s) => answers[`${q.num}_${s.label}`] === s.key
                            ).length;
                            const pts = iboTable[okCount] ?? 0;
                            if (okCount === stmts.length && stmts.length > 0) {
                              cellCls =
                                "border-[var(--ok-border)] bg-[var(--ok-bg)] text-[var(--ok)]";
                            } else if (pts > 0) {
                              cellCls =
                                "border-[var(--warn-border)] bg-[var(--warn-bg)] text-[var(--warn)]";
                            } else {
                              cellCls =
                                "border-[var(--err-border)] bg-[var(--err-bg)] text-[var(--err)]";
                            }
                          } else if (
                            answeredCount === stmts.length &&
                            stmts.length > 0
                          ) {
                            cellCls =
                              "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]";
                          } else if (answeredCount > 0) {
                            cellCls =
                              "border-[var(--border-strong)] bg-[var(--surface)] text-[var(--ink)]";
                          }
                        } else {
                          const picked = getMcqAnswer(answers, q.num);
                          if (graded) {
                            cellCls =
                              String(picked) === String(q.answer)
                                ? "border-[var(--ok-border)] bg-[var(--ok-bg)] text-[var(--ok)]"
                                : "border-[var(--err-border)] bg-[var(--err-bg)] text-[var(--err)]";
                          } else if (
                            picked !== undefined &&
                            String(picked) !== ""
                          ) {
                            cellCls =
                              "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]";
                          }
                        }

                        return (
                          <motion.button
                            key={q.id}
                            type="button"
                            whileTap={{ scale: 0.9 }}
                            transition={SPRING_SNAPPY}
                            onClick={() => jumpToQuestion(idx, q.num)}
                            className={`font-mono-tabular h-8 cursor-pointer rounded border text-xs font-medium transition-colors duration-150 ${cellCls}`}
                          >
                            {q.num}
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>
                </AnimatedAccordion>
              </section>
            )}

            {/* Part 1 Header */}
            {exam.mode === "mixed" && exam.questions.length > 0 && (
              <div className="mb-4 flex items-baseline justify-between border-b border-[var(--hairline)] pb-2 text-sm">
                <span className="font-medium text-[var(--ink)]">
                  {exam.part1Title || "Part 1"}
                </span>
                <span className="font-mono-tabular text-xs text-[var(--muted)]">
                  {exam.part1Meta || ""}
                </span>
              </div>
            )}

            {/* Part 1 Questions (staggered entrance per page) */}
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`page-${currentPage}-${pageSize}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: EASE_OUT }}
                className="space-y-4"
              >
                {visiblePart1.map((q, idx) => (
                  <Part1Card
                    key={q.id}
                    index={idx}
                    exam={exam}
                    q={q}
                    answers={answers}
                    graded={graded}
                    isEn={isEn}
                    isDecimal={isDecimal}
                    iboTable={iboTable}
                    UI={UI}
                    solOpen={Boolean(openSolutions[`p1_${q.num}`])}
                    onToggleSol={() =>
                      setOpenSolutions((prev) => ({
                        ...prev,
                        [`p1_${q.num}`]: !prev[`p1_${q.num}`],
                      }))
                    }
                    onToggleMcq={toggleMcq}
                    onToggleMtf={toggleMtf}
                    renderDiagram={renderDiagram}
                  />
                ))}
              </motion.div>
            </AnimatePresence>

            {/* Part 2 Section */}
            {exam.mode === "mixed" && exam.part2.length > 0 && (
              <div className="mt-8">
                <div className="mb-4 flex items-baseline justify-between border-b border-[var(--hairline)] pb-2 text-sm">
                  <span className="font-medium text-[var(--ink)]">
                    {exam.part2Title || "Part 2"}
                  </span>
                  <span className="font-mono-tabular text-xs text-[var(--muted)]">
                    {exam.part2Meta || ""}
                  </span>
                </div>
                <div className="space-y-4">
                  {exam.part2.map((p, idx) => (
                    <Part2Card
                      key={p.id}
                      index={idx}
                      p={p}
                      answers={answers}
                      graded={graded}
                      isEn={isEn}
                      UI={UI}
                      solOpen={Boolean(openSolutions[`p2_${p.id}`])}
                      onToggleSol={() =>
                        setOpenSolutions((prev) => ({
                          ...prev,
                          [`p2_${p.id}`]: !prev[`p2_${p.id}`],
                        }))
                      }
                      onChangeField={setPart2Val}
                      renderDiagram={renderDiagram}
                    />
                  ))}
                </div>
              </div>
            )}
          </main>

          {/* Sticky Bottom Progress & Check Bar */}
          <footer className="fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--hairline)] bg-[var(--paper)]/95 backdrop-blur-sm">
            <div className="h-1 w-full bg-[var(--surface)]">
              <motion.div
                className="h-full origin-left bg-[var(--accent)]"
                animate={{ scaleX: progressRatio }}
                transition={SPRING_SNAPPY}
              />
            </div>
            <div className="mx-auto flex h-14 max-w-[768px] items-center justify-between gap-4 px-4 sm:px-6">
              <div className="font-mono-tabular text-xs text-[var(--secondary)] sm:text-sm">
                {UI.answered} {summary.doneItems} / {summary.totalItems}{" "}
                <span className="font-sans text-[var(--muted)]">
                  {exam.mode === "mtf"
                    ? isEn
                      ? "items"
                      : "ข้อย่อย"
                    : isEn
                      ? "questions"
                      : "ข้อ"}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  transition={SPRING_SNAPPY}
                  onClick={handleReset}
                  className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--paper)] px-3 text-xs font-medium text-[var(--secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--ink)] sm:text-sm"
                >
                  <RotateCcw className="h-4 w-4 text-[var(--muted)]" strokeWidth={1.5} />
                  <span>{UI.reset}</span>
                </motion.button>
                <motion.button
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.96 }}
                  transition={SPRING_SNAPPY}
                  onClick={() => handleGrade(true)}
                  className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-[var(--ink)] px-4 text-xs font-medium text-white transition-colors duration-150 hover:bg-[var(--accent)] sm:text-sm"
                >
                  <Check className="h-4 w-4" strokeWidth={1.5} />
                  <span>{UI.check}</span>
                </motion.button>
              </div>
            </div>
          </footer>
        </>
      )}
    </div>
  );
}

const Part1Card = React.memo(function Part1Card({
  index,
  exam,
  q,
  answers,
  graded,
  isEn,
  isDecimal,
  iboTable,
  UI,
  solOpen,
  onToggleSol,
  onToggleMcq,
  onToggleMtf,
  renderDiagram,
}: {
  index: number;
  exam: ExamDetail;
  q: Part1Question;
  answers: AnswerMap;
  graded: boolean;
  isEn: boolean;
  isDecimal: boolean;
  iboTable: Record<number, number>;
  UI: Record<string, string>;
  solOpen: boolean;
  onToggleSol: () => void;
  onToggleMcq: (num: number, val: string | number) => void;
  onToggleMtf: (num: number, label: string, val: "T" | "F") => void;
  renderDiagram: (item: { svg?: string; diagram?: string }) => React.ReactNode;
}) {
  const maxPts = getQuestionMaxPts(exam, q);
  const paddedNum = String(q.num).padStart(2, "0");

  let cardBorder = "border-[var(--hairline)]";
  let statusText = `${formatPts(maxPts, isDecimal)} ${UI.ptsUnit}`;
  let statusColor = "text-[var(--muted)]";

  if (graded) {
    if (exam.mode === "mtf") {
      const stmts = q.stmts || [];
      let qCorrect = 0;
      let qAnswered = 0;
      stmts.forEach((s) => {
        const chosen = answers[`${q.num}_${s.label}`];
        if (chosen) qAnswered++;
        if (chosen === s.key) qCorrect++;
      });
      const qPts = iboTable[qCorrect] ?? 0;
      if (qCorrect === stmts.length && stmts.length > 0) {
        cardBorder = "border-[var(--ok-border)]";
        statusText = `${UI.correctLabel} +${formatPts(qPts, isDecimal)} (${qCorrect}/${stmts.length})`;
        statusColor = "text-[var(--ok)]";
      } else if (qPts > 0) {
        cardBorder = "border-[var(--warn-border)]";
        statusText = `${UI.partialLabel} +${formatPts(qPts, isDecimal)} (${qCorrect}/${stmts.length})`;
        statusColor = "text-[var(--warn)]";
      } else {
        cardBorder = "border-[var(--err-border)]";
        const lbl = qAnswered === 0 ? UI.unansweredLabel : UI.wrongLabel;
        statusText = `${lbl} +${formatPts(0, isDecimal)} (${qCorrect}/${stmts.length})`;
        statusColor = "text-[var(--err)]";
      }
    } else {
      const picked = getMcqAnswer(answers, q.num);
      if (String(picked) === String(q.answer)) {
        cardBorder = "border-[var(--ok-border)]";
        statusText = `${UI.correctLabel} (+${formatPts(maxPts, isDecimal)})`;
        statusColor = "text-[var(--ok)]";
      } else {
        cardBorder = "border-[var(--err-border)]";
        statusText =
          picked !== undefined
            ? `${UI.wrongLabel} (${UI.keyPrefix}: ${q.answer})`
            : `${UI.unansweredLabel} (${UI.keyPrefix}: ${q.answer})`;
        statusColor = "text-[var(--err)]";
      }
    }
  }

  const labels = getChoiceLabels(exam, q);
  const pickedMcq = getMcqAnswer(answers, q.num);

  return (
    <motion.section
      id={`q-card-${q.num}`}
      initial={index < 8 ? { opacity: 0, y: 10 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.28,
        delay: Math.min(index, 7) * 0.03,
        ease: EASE_OUT,
      }}
      className={`scroll-mt-20 rounded-xl border bg-[var(--paper)] p-5 shadow-[var(--shadow-sm)] transition-colors duration-200 sm:p-6 ${cardBorder}`}
    >
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <span className="font-mono-tabular text-sm font-medium text-[var(--ink)]">
          {paddedNum}
        </span>
        <motion.span
          key={statusText}
          initial={graded ? { opacity: 0, y: -4 } : false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: EASE_OUT }}
          className={`font-mono-tabular text-xs font-medium ${statusColor}`}
        >
          {statusText}
        </motion.span>
      </div>

      <RichContent html={q.stem} className="mb-4 text-[var(--ink)]" />

      {Array.isArray(q.statements) && q.statements.length > 0 && (
        <ul className="mb-4 list-disc space-y-1 pl-5 text-[var(--ink)]">
          {q.statements.map((st, idx) => (
            <li key={idx}>
              <RichContent html={st} inline />
            </li>
          ))}
        </ul>
      )}

      {renderDiagram(q)}

      {q.promptEnd && (
        <RichContent html={q.promptEnd} className="mb-4 text-[var(--ink)]" />
      )}

      {exam.mode === "mtf" ? (
        <div>
          <p className="mb-3 text-sm font-medium text-[var(--secondary)]">
            {q.leadIn || exam.defaultLeadIn || "ข้อความต่อไปนี้ถูกหรือผิด"}
          </p>
          <div className="divide-y divide-[var(--hairline)] overflow-hidden rounded-lg border border-[var(--hairline)]">
            {(q.stmts || []).map((s) => {
              const keyId = `${q.num}_${s.label}`;
              const chosen = answers[keyId];
              const isOk = chosen === s.key;
              return (
                <div
                  key={s.label}
                  className={`flex items-start gap-3 p-3 transition-colors duration-200 ${
                    !graded
                      ? ""
                      : isOk
                        ? "bg-[var(--ok-bg)]"
                        : "bg-[var(--err-bg)]"
                  }`}
                >
                  <span className="font-mono-tabular w-5 shrink-0 font-medium text-[var(--ink)]">
                    {s.label}.
                  </span>
                  <div className="min-w-0 flex-1">
                    <RichContent html={s.html} />
                    {graded && !isOk && (
                      <motion.div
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
                      </motion.div>
                    )}
                  </div>
                  <div className="relative flex shrink-0 overflow-hidden rounded-md border border-[var(--border)] bg-[var(--paper)] p-0.5">
                    {(["T", "F"] as const).map((opt) => {
                      const active = chosen === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => onToggleMtf(q.num, s.label, opt)}
                          className={`font-mono-tabular relative h-7 w-9 cursor-pointer rounded text-xs font-medium transition-colors duration-150 ${
                            active
                              ? "text-white"
                              : "text-[var(--secondary)] hover:text-[var(--ink)]"
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId={`tf-thumb-${q.num}-${s.label}`}
                              transition={SPRING_SNAPPY}
                              className="absolute inset-0 rounded bg-[var(--accent)]"
                            />
                          )}
                          <span className="relative z-10">{opt}</span>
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
        <div className="space-y-2">
          {(q.choices || []).map((txt, idx) => {
            const badgeVal = labels[idx];
            const selected = String(pickedMcq) === String(badgeVal);
            const isAns = String(badgeVal) === String(q.answer);
            let cls =
              "border-[var(--hairline)] bg-[var(--paper)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]";
            if (graded && isAns) {
              cls = "border-[var(--ok-border)] bg-[var(--ok-bg)]";
            } else if (graded && selected && !isAns) {
              cls = "border-[var(--err-border)] bg-[var(--err-bg)]";
            } else if (selected) {
              cls = "border-[var(--accent)] bg-[var(--accent-soft)]";
            }
            return (
              <motion.button
                key={idx}
                type="button"
                whileTap={{ scale: 0.988 }}
                transition={SPRING_SNAPPY}
                onClick={() => onToggleMcq(q.num, badgeVal)}
                className={`flex w-full cursor-pointer items-start gap-3 rounded-lg border px-4 py-3 text-left transition-[background-color,border-color] duration-150 ${cls}`}
              >
                <motion.span
                  animate={{ scale: selected ? [1, 1.18, 1] : 1 }}
                  transition={SPRING_SNAPPY}
                  className={`font-mono-tabular mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-medium transition-colors duration-150 ${
                    selected
                      ? "bg-[var(--accent)] text-white"
                      : "border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--secondary)]"
                  }`}
                >
                  {badgeVal}
                </motion.span>
                <RichContent html={txt} inline className="min-w-0 flex-1" />
              </motion.button>
            );
          })}
        </div>
      )}

      {/* Solution toggle (only revealed after grading) */}
      {graded && (
        <div className="mt-4 border-t border-[var(--hairline)] pt-3">
          <button
            type="button"
            onClick={onToggleSol}
            className="inline-flex cursor-pointer items-center gap-2 border-0 bg-transparent p-0 text-xs font-medium text-[var(--accent)] hover:underline"
          >
            {solOpen ? (
              <EyeOff className="h-4 w-4" strokeWidth={1.5} />
            ) : (
              <Eye className="h-4 w-4" strokeWidth={1.5} />
            )}
            <span>{solOpen ? UI.hideSol : UI.showSol}</span>
          </button>

          <AnimatedAccordion open={solOpen}>
            <div className="mt-3 rounded-lg border border-[var(--hairline)] bg-[var(--surface-subtle)] p-4 text-sm">
              {exam.mode === "mtf" ? (
                <div>
                  <div className="font-mono-tabular mb-2 text-xs font-medium text-[var(--ink)]">
                    {isEn ? "Key" : "เฉลยข้อ"} {paddedNum}:{" "}
                    {(q.stmts || []).map((s) => `${s.label}:${s.key}`).join("  ")}
                  </div>
                  <div className="space-y-2">
                    {(q.stmts || []).map((s) => (
                      <div key={s.label} className="flex items-start gap-2">
                        <span
                          className={`font-mono-tabular shrink-0 rounded px-2 py-0.5 text-xs font-medium ${
                            s.key === "T"
                              ? "bg-[var(--ok-bg)] text-[var(--ok)]"
                              : "bg-[var(--err-bg)] text-[var(--err)]"
                          }`}
                        >
                          {s.label}.{" "}
                          {s.key === "T"
                            ? isEn
                              ? "True"
                              : "ถูก"
                            : isEn
                              ? "False"
                              : "ผิด"}
                        </span>
                        <RichContent
                          html={s.expHtml || ""}
                          className="min-w-0 flex-1 text-[var(--secondary)]"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div>
                  <div className="mb-1 text-xs font-medium text-[var(--ink)]">
                    {isEn ? "Solution" : "เฉลยข้อ"} {paddedNum}:{" "}
                    {isEn ? "Choice" : "คำตอบ"} {q.answer}
                  </div>
                  <RichContent
                    html={q.solutionHtml || ""}
                    className="text-[var(--secondary)]"
                  />
                </div>
              )}
            </div>
          </AnimatedAccordion>
        </div>
      )}
    </motion.section>
  );
});

const Part2Card = React.memo(function Part2Card({
  index,
  p,
  answers,
  graded,
  isEn,
  UI,
  solOpen,
  onToggleSol,
  onChangeField,
  renderDiagram,
}: {
  index: number;
  p: Part2Problem;
  answers: AnswerMap;
  graded: boolean;
  isEn: boolean;
  UI: Record<string, string>;
  solOpen: boolean;
  onToggleSol: () => void;
  onChangeField: (fieldId: string, val: string) => void;
  renderDiagram: (item: { svg?: string; diagram?: string }) => React.ReactNode;
}) {
  let pEarned = 0;
  p.fields.forEach((f) => {
    if (checkPart2Field(f, answers[f.id])) pEarned += f.pts;
  });

  let cardBorder = "border-[var(--hairline)]";
  if (graded) {
    if (pEarned === p.totalPts) cardBorder = "border-[var(--ok-border)]";
    else if (pEarned > 0) cardBorder = "border-[var(--warn-border)]";
    else cardBorder = "border-[var(--err-border)]";
  }

  return (
    <motion.section
      initial={index < 8 ? { opacity: 0, y: 10 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.28,
        delay: Math.min(index, 7) * 0.03,
        ease: EASE_OUT,
      }}
      className={`rounded-xl border bg-[var(--paper)] p-5 shadow-[var(--shadow-sm)] transition-colors duration-200 sm:p-6 ${cardBorder}`}
    >
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <span className="text-sm font-medium text-[var(--ink)]">{p.title}</span>
        <span className="font-mono-tabular text-xs font-medium text-[var(--muted)]">
          {graded ? `${pEarned} / ${p.totalPts}` : `${p.totalPts}`} {UI.ptsUnit}
        </span>
      </div>

      <RichContent html={p.stem} className="mb-4 text-[var(--ink)]" />
      {renderDiagram(p)}

      <div className="mt-4 space-y-3 rounded-lg border border-[var(--hairline)] bg-[var(--surface-subtle)] p-4">
        {p.fields.map((f) => {
          const ok = checkPart2Field(f, answers[f.id]);
          return (
            <div key={f.id} className="flex flex-wrap items-center gap-3 text-sm">
              <RichContent
                html={f.label}
                inline
                className="font-medium text-[var(--ink)]"
              />
              {f.type === "select" && Array.isArray(f.options) ? (
                <select
                  value={String(answers[f.id] ?? "")}
                  onChange={(e) => onChangeField(f.id, e.target.value)}
                  className={`h-9 rounded-md border px-3 text-sm outline-none transition-colors duration-150 focus:border-[var(--accent)] ${
                    !graded
                      ? "border-[var(--border)] bg-[var(--paper)]"
                      : ok
                        ? "border-[var(--ok)] bg-[var(--ok-bg)]"
                        : "border-[var(--err)] bg-[var(--err-bg)]"
                  }`}
                >
                  <option value="">{isEn ? "Select" : "เลือก"}</option>
                  {f.options.map((opt) => (
                    <option key={opt} value={opt}>
                      {formatSelectOption(opt)}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={String(answers[f.id] ?? "")}
                  onChange={(e) => onChangeField(f.id, e.target.value)}
                  placeholder={f.placeholder || ""}
                  className={`font-mono-tabular h-9 w-40 rounded-md border px-3 text-sm outline-none transition-colors duration-150 focus:border-[var(--accent)] ${
                    !graded
                      ? "border-[var(--border)] bg-[var(--paper)]"
                      : ok
                        ? "border-[var(--ok)] bg-[var(--ok-bg)]"
                        : "border-[var(--err)] bg-[var(--err-bg)]"
                  }`}
                />
              )}
              {f.unit && <span className="text-[var(--muted)]">{f.unit}</span>}
              {graded && !ok && (
                <span className="font-mono-tabular text-xs font-medium text-[var(--err)]">
                  {UI.keyPrefix}:{" "}
                  <RichContent
                    html={String(f.displayAnswer || f.display || f.expected || "")}
                    inline
                  />
                </span>
              )}
            </div>
          );
        })}
      </div>

      {graded && p.solutionHtml && (
        <div className="mt-4 border-t border-[var(--hairline)] pt-3">
          <button
            type="button"
            onClick={onToggleSol}
            className="inline-flex cursor-pointer items-center gap-2 border-0 bg-transparent p-0 text-xs font-medium text-[var(--accent)] hover:underline"
          >
            {solOpen ? (
              <EyeOff className="h-4 w-4" strokeWidth={1.5} />
            ) : (
              <Eye className="h-4 w-4" strokeWidth={1.5} />
            )}
            <span>{solOpen ? UI.hideSol : UI.showSol}</span>
          </button>
          <AnimatedAccordion open={solOpen}>
            <div className="mt-3 rounded-lg border border-[var(--hairline)] bg-[var(--surface-subtle)] p-4 text-sm">
              <div className="mb-1 text-xs font-medium text-[var(--ink)]">
                {p.title}
              </div>
              <RichContent
                html={p.solutionHtml}
                className="text-[var(--secondary)]"
              />
            </div>
          </AnimatedAccordion>
        </div>
      )}
    </motion.section>
  );
});
