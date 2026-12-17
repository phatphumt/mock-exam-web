"use client";

import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, m } from "motion/react";
import {
  Archive,
  ArrowRight,
  BookOpen,
  Clock,
  Code2,
  FileText,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type { ExamMode, ExamSummary } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EASE_OUT, SPRING_SNAPPY } from "./MotionPrimitives";

// Admin tools are rarely used; keep them out of the catalog's initial JS bundle
const ExamAdminDialog = dynamic(
  () => import("./exam/ExamAdminDialog").then((mod) => mod.ExamAdminDialog),
  { ssr: false }
);

interface ExamCatalogProps {
  initialExams: ExamSummary[];
}

interface ProgressInfo {
  done: number;
  total: number;
  label: string;
  ratio: number;
}

function getModeBadgeLabel(mode: ExamMode): string {
  if (mode === "mtf") return "IBO MTF";
  if (mode === "mixed") return "Mixed";
  return "MCQ";
}

export function ExamCatalog({ initialExams }: ExamCatalogProps) {
  const [exams, setExams] = useState<ExamSummary[]>(initialExams);
  const [search, setSearch] = useState("");
  const [activeSubject, setActiveSubject] = useState("All");
  const [viewMode, setViewMode] = useState<"active" | "archived">("active");
  const [progressMap, setProgressMap] = useState<Record<string, ProgressInfo>>(
    {}
  );
  const [manageOpen, setManageOpen] = useState(false);
  const [adminMounted, setAdminMounted] = useState(false);
  const router = useRouter();

  // Prefetch an exam only on intent (hover/focus/touch), not for every row in the viewport
  const prefetchExam = (slug: string) => {
    router.prefetch(`/exams/${slug}`);
  };

  useEffect(() => {
    const next: Record<string, ProgressInfo> = {};
    for (const exam of exams) {
      if (!exam.storageKey || !exam.questionCount) continue;
      try {
        const raw = localStorage.getItem(exam.storageKey);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        const map = parsed && parsed.mcq ? parsed.mcq : parsed;
        if (!map || typeof map !== "object") continue;
        const count = Object.keys(map).filter((k) => Boolean(map[k])).length;
        if (count > 0) {
          const denom =
            exam.mode === "mtf" ? exam.questionCount * 4 : exam.questionCount;
          const ratio = denom > 0 ? Math.min(1, count / denom) : 0;
          next[exam.slug] = {
            done: count,
            total: denom,
            ratio,
            label:
              exam.mode === "mtf"
                ? `${count}/${denom} ข้อย่อย`
                : `${count}/${exam.questionCount}`,
          };
        }
      } catch {
        // Ignore malformed localStorage entries
      }
    }
    setProgressMap(next);
  }, [exams]);

  const activeCount = useMemo(
    () => exams.filter((e) => !e.isArchived).length,
    [exams]
  );
  const archivedCount = useMemo(
    () => exams.filter((e) => e.isArchived).length,
    [exams]
  );

  const subjects = useMemo(() => {
    const scoped = exams.filter((e) =>
      viewMode === "archived" ? e.isArchived : !e.isArchived
    );
    const unique = Array.from(
      new Set(scoped.map((e) => e.subject).filter(Boolean))
    );
    return ["All", ...unique];
  }, [exams, viewMode]);

  useEffect(() => {
    if (activeSubject !== "All" && !subjects.includes(activeSubject)) {
      setActiveSubject("All");
    }
  }, [subjects, activeSubject]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return exams.filter((exam) => {
      if (viewMode === "archived" ? !exam.isArchived : exam.isArchived) {
        return false;
      }
      if (activeSubject !== "All" && exam.subject !== activeSubject) return false;
      if (!needle) return true;
      const hay = [
        exam.title,
        exam.subtitle,
        exam.subject,
        exam.level,
        exam.formatSummary,
        exam.slug,
        ...exam.tags,
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(needle);
    });
  }, [exams, viewMode, activeSubject, search]);

  const handleExamUpdated = (updated: ExamSummary) => {
    setExams((prev) =>
      prev.map((e) => (e.slug === updated.slug ? { ...e, ...updated } : e))
    );
  };

  return (
    <main
      id="main-content"
      className="mx-auto max-w-[820px] px-4 py-8 pb-20 sm:px-6 sm:py-12"
    >
      {/* Editorial Masthead */}
      <m.header
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, ease: EASE_OUT }}
        className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5"
      >
        <div>
          <p className="font-mono-tabular mb-1 text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
            Practice Exam Archive
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="m-0 text-2xl font-semibold leading-tight tracking-[-0.02em] text-foreground sm:text-[1.75rem]">
              phatphummock888
            </h1>
            <Badge
              variant="secondary"
              role="status"
              aria-atomic="true"
              className="font-mono-tabular whitespace-nowrap text-xs font-medium text-muted-foreground"
            >
              {filtered.length} ชุดข้อสอบ
            </Badge>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setAdminMounted(true);
              setManageOpen(true);
            }}
            className="h-8 gap-1.5 bg-card text-xs text-muted-foreground hover:text-foreground"
          >
            <SlidersHorizontal
              className="h-3.5 w-3.5"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span>จัดการ</span>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            asChild
            className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <Link href="/api-docs">
              <Code2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              <span>API</span>
            </Link>
          </Button>
        </div>
      </m.header>

      {/* Active / Archive Switcher */}
      <Tabs
        value={viewMode}
        onValueChange={(v) => setViewMode(v as "active" | "archived")}
        className="mb-4"
      >
        <TabsList className="h-9 bg-secondary p-1">
          <TabsTrigger value="active" className="gap-2 whitespace-nowrap px-3 text-xs sm:text-sm">
            <span>ข้อสอบปัจจุบัน</span>
            <span className="font-mono-tabular text-xs text-muted-foreground">
              {activeCount}
            </span>
          </TabsTrigger>
          <TabsTrigger value="archived" className="gap-2 whitespace-nowrap px-3 text-xs sm:text-sm">
            <span>คลังเก็บ (Web only)</span>
            <span className="font-mono-tabular text-xs text-muted-foreground">
              {archivedCount}
            </span>
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Unified Academic Ledger Sheet */}
      <m.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.36, delay: 0.04, ease: EASE_OUT }}
      >
        <Card className="gap-0 overflow-hidden py-0">
          {/* Filter & Search Toolbar */}
          <div className="flex flex-col gap-3 border-b border-border bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="relative flex-1">
              <Label htmlFor="catalog-search" className="sr-only">
                ค้นหาข้อสอบหรือหัวข้อ
              </Label>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <Input
                id="catalog-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหาข้อสอบ รายวิชา หรือระดับชั้น..."
                autoComplete="off"
                className="h-10 bg-card pl-9 pr-9"
              />
              <AnimatePresence>
                {search && (
                  <m.div
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    transition={{ duration: 0.14 }}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2"
                  >
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="ล้างคำค้นหา"
                      onClick={() => setSearch("")}
                      className="h-7 w-7 text-muted-foreground hover:text-foreground"
                    >
                      <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                    </Button>
                  </m.div>
                )}
              </AnimatePresence>
            </div>

            <Tabs
              value={activeSubject}
              onValueChange={setActiveSubject}
              className="shrink-0"
            >
              <TabsList className="h-auto flex-wrap bg-secondary p-1">
                {subjects.map((subj) => (
                  <TabsTrigger
                    key={subj}
                    value={subj}
                    className="h-8 whitespace-nowrap px-3 text-xs sm:text-sm"
                  >
                    {subj === "All" ? "ทั้งหมด" : subj}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>

          {/* Ruled Student-First Ledger Rows */}
          <div className="divide-y divide-border" aria-live="polite">
            {filtered.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-muted-foreground">
                {viewMode === "archived"
                  ? "ยังไม่มีข้อสอบในคลังเก็บ"
                  : "ไม่พบข้อสอบที่ตรงกับคำค้นหา"}
              </div>
            ) : (
              filtered.map((exam, idx) => {
                const prog = progressMap[exam.slug];
                const metaParts = [
                  exam.subject,
                  exam.level,
                  exam.formatSummary || exam.summary,
                ].filter(Boolean);

                return (
                  <m.article
                    key={exam.slug}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.2,
                      delay: Math.min(idx, 6) * 0.025,
                      ease: EASE_OUT,
                    }}
                    className="p-5 transition-colors duration-150 hover:bg-muted/35 sm:px-6 sm:py-6"
                  >
                      {/* Row 1: Index + Title + Mode Pill | Date */}
                      <div className="mb-2 flex items-start justify-between gap-4">
                        <div className="flex min-w-0 items-baseline gap-3">
                          <span className="font-mono-tabular hidden w-6 shrink-0 text-xs font-medium text-muted-foreground sm:inline">
                            {String(idx + 1).padStart(2, "0")}
                          </span>
                          <div className="flex min-w-0 flex-wrap items-center gap-2">
                            <h2 className="m-0 text-base font-semibold leading-snug text-foreground">
                              <Link
                                href={`/exams/${exam.slug}`}
                                prefetch={false}
                                onMouseEnter={() => prefetchExam(exam.slug)}
                                onFocus={() => prefetchExam(exam.slug)}
                                onTouchStart={() => prefetchExam(exam.slug)}
                                className="text-foreground no-underline transition-colors duration-150 hover:text-primary"
                              >
                                {exam.title}
                              </Link>
                            </h2>
                            <Badge
                              variant="outline"
                              className="font-mono-tabular h-5 shrink-0 whitespace-nowrap rounded px-1.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground"
                            >
                              {getModeBadgeLabel(exam.mode)}
                            </Badge>
                          </div>
                        </div>

                        <time
                          dateTime={exam.date}
                          className="font-mono-tabular shrink-0 pt-0.5 text-xs text-muted-foreground"
                        >
                          {exam.date}
                        </time>
                      </div>

                      {/* Row 2: Subject / Level / Format metadata + status */}
                      <div className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm text-muted-foreground sm:pl-9">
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

                        {!exam.isArchived && exam.expiresAt && (
                          <Badge
                            variant="outline"
                            className="ml-1 gap-1.5 whitespace-nowrap border-[var(--warn-border)] bg-[var(--warn-bg)] font-mono-tabular text-[var(--warn)]"
                          >
                            <Clock
                              className="h-3 w-3"
                              strokeWidth={1.5}
                              aria-hidden="true"
                            />
                            <span>หมดอายุ {exam.expiresAt.slice(0, 10)}</span>
                          </Badge>
                        )}

                        {exam.isArchived && (
                          <Badge
                            variant="secondary"
                            className="ml-1 gap-1.5 whitespace-nowrap text-muted-foreground"
                          >
                            <Archive
                              className="h-3 w-3"
                              strokeWidth={1.5}
                              aria-hidden="true"
                            />
                            <span>เฉพาะทำบนเว็บ · ลบ PDF ถาวรแล้ว</span>
                          </Badge>
                        )}
                      </div>

                      {/* Row 3: Resume/Start CTA + Progress + PDF Links */}
                      <div className="flex flex-wrap items-center gap-3 sm:pl-9">
                        <m.div
                          whileHover={{ y: -1 }}
                          whileTap={{ scale: 0.97 }}
                          transition={SPRING_SNAPPY}
                        >
                          <Button size="sm" asChild className="group h-9 gap-2 px-4">
                            <Link
                              href={`/exams/${exam.slug}`}
                              prefetch={false}
                              onMouseEnter={() => prefetchExam(exam.slug)}
                              onFocus={() => prefetchExam(exam.slug)}
                              onTouchStart={() => prefetchExam(exam.slug)}
                            >
                              <span>{prog ? "ทำต่อ" : "ทำข้อสอบ"}</span>
                              <ArrowRight
                                className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                                strokeWidth={1.5}
                                aria-hidden="true"
                              />
                            </Link>
                          </Button>
                        </m.div>

                        {prog && (
                          <div className="flex items-center gap-2 rounded-md border border-border bg-muted/40 px-2.5 py-1">
                            <Progress
                              value={prog.ratio * 100}
                              className="h-1.5 w-14"
                            />
                            <span className="font-mono-tabular whitespace-nowrap text-xs font-medium text-primary">
                              {prog.label}
                            </span>
                          </div>
                        )}

                        {!exam.isArchived && (
                          <div className="flex items-center gap-1 sm:ml-auto">
                            {exam.examPdfUrl && (
                              <Button
                                variant="ghost"
                                size="sm"
                                asChild
                                className="h-9 gap-1.5 text-xs text-muted-foreground hover:text-primary"
                              >
                                <a
                                  href={exam.examPdfUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  <FileText
                                    className="h-4 w-4"
                                    strokeWidth={1.5}
                                    aria-hidden="true"
                                  />
                                  <span>ข้อสอบ PDF</span>
                                </a>
                              </Button>
                            )}
                            {exam.solutionsPdfUrl && (
                              <Button
                                variant="ghost"
                                size="sm"
                                asChild
                                className="h-9 gap-1.5 text-xs text-muted-foreground hover:text-primary"
                              >
                                <a
                                  href={exam.solutionsPdfUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  <BookOpen
                                    className="h-4 w-4"
                                    strokeWidth={1.5}
                                    aria-hidden="true"
                                  />
                                  <span>เฉลย PDF</span>
                                </a>
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
                  </m.article>
                );
              })
            )}
          </div>
        </Card>
      </m.section>

      {adminMounted && (
        <ExamAdminDialog
          open={manageOpen}
          onOpenChange={setManageOpen}
          exams={exams}
          onExamUpdated={handleExamUpdated}
        />
      )}
    </main>
  );
}
