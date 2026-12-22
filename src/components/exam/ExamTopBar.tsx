"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { ExamDetail } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { ShareButton } from "../ShareButton";
import { ThemeToggle } from "../ThemeToggle";
import type { ExamUiStrings } from "./exam-ui";

interface ExamTopBarProps {
  exam: ExamDetail;
  UI: ExamUiStrings;
  isEn: boolean;
  hasPdfs: boolean;
  isSplitView: boolean;
  showExamPane: boolean;
  showSolPane: boolean;
  onToggleSplitView: () => void;
  onToggleExamPane: () => void;
  onToggleSolPane: () => void;
}

export function ExamTopBar({
  exam,
  UI,
  isEn,
  hasPdfs,
  isSplitView,
  showExamPane,
  showSolPane,
  onToggleSplitView,
  onToggleExamPane,
  onToggleSolPane,
}: ExamTopBarProps) {
  const split = isSplitView && hasPdfs;
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-border bg-background px-2 sm:px-4">
      <div className="flex min-w-0 items-center gap-1">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/" aria-label={UI.back} title={UI.back}>
            <ArrowLeft aria-hidden="true" />
          </Link>
        </Button>
        {split && (
          <h1 className="display truncate text-lg sm:text-xl">{exam.title}</h1>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {split && exam.examPdfUrl && (
          <Button type="button" variant="ghost" size="sm" onClick={onToggleExamPane} className="hidden md:inline-flex">
            {showExamPane ? UI.splitHideExam : UI.splitShowExam}
          </Button>
        )}
        {split && exam.solutionsPdfUrl && (
          <Button type="button" variant="ghost" size="sm" onClick={onToggleSolPane} className="hidden md:inline-flex">
            {showSolPane ? UI.splitHideSol : UI.splitShowSol}
          </Button>
        )}
        {!split && exam.examPdfUrl && (
          <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
            <a href={exam.examPdfUrl} target="_blank" rel="noopener noreferrer">
              {UI.examPdf}
            </a>
          </Button>
        )}
        {!split && exam.solutionsPdfUrl && (
          <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
            <a href={exam.solutionsPdfUrl} target="_blank" rel="noopener noreferrer">
              {UI.solPdf}
            </a>
          </Button>
        )}
        <ShareButton slug={exam.slug} title={exam.title} isEn={isEn} compact />
        {hasPdfs && (
          <Button type="button" variant="outline" size="sm" onClick={onToggleSplitView}>
            {isSplitView ? UI.toFullMode : UI.toSplitMode}
          </Button>
        )}
        <ThemeToggle isEn={isEn} />
      </div>
    </header>
  );
}
