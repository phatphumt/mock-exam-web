"use client";

import React from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  ArrowLeft,
  BookOpen,
  Columns2,
  FileText,
  Flag,
  Grid2x2,
  List,
} from "lucide-react";
import type { ExamDetail } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { SPRING_SNAPPY } from "../MotionPrimitives";
import type { ExamUiStrings } from "./exam-ui";

interface ExamTopBarProps {
  exam: ExamDetail;
  UI: ExamUiStrings;
  hasPdfs: boolean;
  isSplitView: boolean;
  showExamPane: boolean;
  showSolPane: boolean;
  doneItems: number;
  totalItems: number;
  flaggedCount: number;
  onToggleSplitView: () => void;
  onToggleExamPane: () => void;
  onToggleSolPane: () => void;
  onOpenNavigator: () => void;
}

export function ExamTopBar({
  exam,
  UI,
  hasPdfs,
  isSplitView,
  showExamPane,
  showSolPane,
  doneItems,
  totalItems,
  flaggedCount,
  onToggleSplitView,
  onToggleExamPane,
  onToggleSolPane,
  onOpenNavigator,
}: ExamTopBarProps) {
  return (
    <header className="sticky top-0 z-30 h-14 border-b border-border bg-card/95 backdrop-blur-sm">
      <div
        className={`mx-auto flex h-full items-center justify-between gap-3 px-4 sm:px-6 ${
          isSplitView && hasPdfs ? "max-w-none" : "max-w-[1064px]"
        }`}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <Button
            variant="ghost"
            size="sm"
            asChild
            className="group h-8 shrink-0 gap-1.5 whitespace-nowrap px-2 text-muted-foreground hover:text-foreground"
          >
            <Link href="/">
              <ArrowLeft
                className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover:-translate-x-0.5"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <span>{UI.back}</span>
            </Link>
          </Button>
          <Separator orientation="vertical" className="hidden h-4 sm:block" />
          <span className="hidden truncate text-sm font-medium text-foreground sm:inline">
            {exam.title}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {!isSplitView && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onOpenNavigator}
              className="h-8 gap-1.5 bg-card px-2.5 text-xs xl:hidden"
            >
              <Grid2x2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span className="hidden sm:inline">{UI.jumpGrid}</span>
              <span className="font-mono-tabular text-muted-foreground">
                {doneItems}/{totalItems}
              </span>
              {flaggedCount > 0 && (
                <span className="font-mono-tabular inline-flex items-center gap-0.5 text-[var(--flag)]">
                  <Flag className="h-3 w-3 fill-current" aria-hidden="true" />
                  {flaggedCount}
                </span>
              )}
            </Button>
          )}

          {isSplitView && hasPdfs && (
            <>
              {exam.examPdfUrl && (
                <Button
                  type="button"
                  variant={showExamPane ? "default" : "outline"}
                  size="sm"
                  aria-pressed={showExamPane}
                  onClick={onToggleExamPane}
                  className="hidden h-8 gap-1.5 text-xs md:inline-flex"
                >
                  <FileText className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  <span>{showExamPane ? UI.splitHideExam : UI.splitShowExam}</span>
                </Button>
              )}
              {exam.solutionsPdfUrl && (
                <Button
                  type="button"
                  variant={showSolPane ? "default" : "outline"}
                  size="sm"
                  aria-pressed={showSolPane}
                  onClick={onToggleSolPane}
                  className="hidden h-8 gap-1.5 text-xs md:inline-flex"
                >
                  <BookOpen className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  <span>{showSolPane ? UI.splitHideSol : UI.splitShowSol}</span>
                </Button>
              )}
            </>
          )}

          {hasPdfs && (
            <motion.div whileTap={{ scale: 0.96 }} transition={SPRING_SNAPPY}>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onToggleSplitView}
                className="h-8 gap-1.5 whitespace-nowrap bg-card px-2.5 text-xs hover:border-primary hover:text-primary"
              >
                {isSplitView ? (
                  <List className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                ) : (
                  <Columns2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                )}
                <span className="sm:hidden">
                  {isSplitView ? UI.toFullModeShort : UI.toSplitModeShort}
                </span>
                <span className="hidden sm:inline">
                  {isSplitView ? UI.toFullMode : UI.toSplitMode}
                </span>
              </Button>
            </motion.div>
          )}

          {!isSplitView && hasPdfs && exam.examPdfUrl && (
            <Button
              variant="ghost"
              size="sm"
              asChild
              className="hidden h-8 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground sm:inline-flex"
            >
              <a
                href={exam.examPdfUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <FileText className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>{UI.examPdf}</span>
              </a>
            </Button>
          )}
          {!isSplitView && hasPdfs && exam.solutionsPdfUrl && (
            <Button
              variant="ghost"
              size="sm"
              asChild
              className="hidden h-8 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground sm:inline-flex"
            >
              <a
                href={exam.solutionsPdfUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <BookOpen className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>{UI.solPdf}</span>
              </a>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
