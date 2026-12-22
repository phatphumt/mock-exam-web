"use client";

import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import type { ExamMode, ExamSummary } from "@/lib/types";
import { daysUntilExpiry } from "@/lib/expiry";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PressButton } from "./MotionPrimitives";
import { ShareButton } from "./ShareButton";
import { ThemeToggle } from "./ThemeToggle";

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
  ratio: number;
}

const MODE_LABEL: Record<ExamMode, string> = {
  mcq: "ปรนัย",
  mtf: "ถูกผิด",
  mixed: "ปรนัยและเติมคำตอบ",
};

/** Many summaries already open with the count, such as "10 ข้อ ข้อละ 4 ข้อย่อย" */
const SUMMARY_HAS_COUNT = /\d+\s*(ข้อ|questions?\b|items?\b)/i;
const SHOW_EXPIRY_WITHIN_DAYS = 60;

function readProgress(exams: ExamSummary[]): Record<string, ProgressInfo> {
  const next: Record<string, ProgressInfo> = {};
  for (const exam of exams) {
    if (!exam.storageKey || !exam.itemCount) continue;
    try {
      const raw = localStorage.getItem(exam.storageKey);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      const map = parsed && parsed.mcq ? parsed.mcq : parsed;
      if (!map || typeof map !== "object") continue;
      const done = Object.keys(map).filter((k) => Boolean(map[k])).length;
      if (done === 0) continue;
      const total = exam.itemCount;
      next[exam.slug] = { done, total, ratio: Math.min(1, done / total) };
    } catch {
      // Ignore malformed localStorage entries
    }
  }
  return next;
}

function expiryText(days: number): string {
  if (days <= 0) return "หมดอายุวันนี้";
  return `เหลือ ${days} วัน`;
}

export function ExamCatalog({ initialExams }: ExamCatalogProps) {
  const [exams, setExams] = useState<ExamSummary[]>(initialExams);
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"active" | "archived">("active");
  const [progressMap, setProgressMap] = useState<Record<string, ProgressInfo>>({});
  // Days left depend on today's date, so they are filled in on the device
  const [now, setNow] = useState<number | null>(null);
  const [manageOpen, setManageOpen] = useState(false);
  const [adminMounted, setAdminMounted] = useState(false);
  const router = useRouter();

  // Prefetch an exam only on intent (hover/focus/touch), not for every row in the viewport
  const prefetchProps = (slug: string) => {
    const prefetch = () => router.prefetch(`/exams/${slug}`);
    return {
      href: `/exams/${slug}`,
      prefetch: false as const,
      onMouseEnter: prefetch,
      onFocus: prefetch,
      onTouchStart: prefetch,
    };
  };

  useEffect(() => {
    setProgressMap(readProgress(exams));
    setNow(Date.now());
  }, [exams]);

  const archivedCount = useMemo(
    () => exams.filter((e) => e.isArchived).length,
    [exams]
  );
  const activeCount = exams.length - archivedCount;

  const groups = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const bySubject = new Map<string, ExamSummary[]>();
    for (const exam of exams) {
      if ((viewMode === "archived") !== exam.isArchived) continue;
      if (needle) {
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
        if (!hay.includes(needle)) continue;
      }
      const list = bySubject.get(exam.subject);
      if (list) list.push(exam);
      else bySubject.set(exam.subject, [exam]);
    }
    return Array.from(bySubject);
  }, [exams, viewMode, search]);

  const resultCount = groups.reduce((n, [, list]) => n + list.length, 0);

  const handleExamUpdated = (updated: ExamSummary) => {
    setExams((prev) =>
      prev.map((e) =>
        e.slug === updated.slug
          ? { ...e, ...updated, questionCount: e.questionCount, itemCount: e.itemCount }
          : e
      )
    );
  };

  return (
    <main id="main-content" className="mx-auto max-w-[1040px] px-4 pb-24 pt-4 sm:px-8 sm:pt-6">
      <div className="-mr-2 flex items-center justify-end gap-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            setAdminMounted(true);
            setManageOpen(true);
          }}
        >
          จัดการ
        </Button>
        <Button variant="ghost" size="sm" asChild>
          <Link href="/api-docs">API</Link>
        </Button>
        <ThemeToggle />
      </div>

      <h1 className="display mb-8 mt-4 text-[clamp(1.75rem,9vw,6rem)] leading-none tracking-[-0.045em] sm:mb-12 sm:mt-6">
        phatphummock888
      </h1>

      <div className="mb-8 flex flex-col-reverse gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-6" role="group" aria-label="เลือกรายการข้อสอบ">
          {(
            [
              ["active", "ข้อสอบปัจจุบัน", activeCount],
              ["archived", "คลังเก็บ", archivedCount],
            ] as const
          ).map(([mode, label, count]) => (
            <PressButton
              press={0.94}
              key={mode}
              type="button"
              aria-pressed={viewMode === mode}
              onClick={() => setViewMode(mode)}
              className={cn(
                "tnum border-b-2 py-1.5",
                viewMode === mode
                  ? "border-foreground font-bold"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              {label} {count}
            </PressButton>
          ))}
        </div>

        <div className="relative sm:w-72">
          <label htmlFor="catalog-search" className="sr-only">
            ค้นหาข้อสอบ
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            id="catalog-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ชื่อข้อสอบ วิชา หรือระดับ"
            autoComplete="off"
            className="px-9 [&::-webkit-search-cancel-button]:hidden"
          />
          {search && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="ล้างคำค้นหา"
              onClick={() => setSearch("")}
              className="absolute right-1 top-1"
            >
              <X aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>

      <p role="status" className="sr-only">
        พบ {resultCount} ชุด
      </p>

      {viewMode === "archived" && resultCount > 0 && (
        <p className="mb-8 max-w-[60ch] text-muted-foreground">
          ชุดที่หมดอายุแล้ว ยังทำบนเว็บได้ แต่ไฟล์ PDF ถูกลบไปแล้ว
        </p>
      )}

      {resultCount === 0 ? (
        <div className="border-t-2 border-foreground py-10">
          <p className="mb-4">
            {search
              ? `ไม่พบข้อสอบที่ตรงกับ “${search}”`
              : viewMode === "archived"
                ? "ยังไม่มีข้อสอบที่หมดอายุ"
                : "ยังไม่มีข้อสอบ เพิ่มชุดแรกได้ผ่าน API"}
          </p>
          {search && (
            <Button type="button" variant="outline" onClick={() => setSearch("")}>
              ล้างคำค้นหา
            </Button>
          )}
        </div>
      ) : (
        groups.map(([subject, list]) => (
          <section
            key={subject}
            aria-label={subject}
            className="mb-12 grid border-t-2 border-foreground md:grid-cols-[220px_minmax(0,1fr)] md:gap-8"
          >
            <h2 className="display pb-1 pt-4 text-2xl">{subject}</h2>
            <ul className="divide-y divide-border">
              {list.map((exam) => {
                const prog = progressMap[exam.slug];
                const days =
                  now !== null && !exam.isArchived
                    ? daysUntilExpiry(exam.expiresAt, now)
                    : null;
                return (
                  <li key={exam.slug} className="group relative py-4 md:first:pt-5">
                    <div className="flex items-baseline justify-between gap-4">
                      <h3 className="text-lg font-bold leading-snug">
                        {/* The link stretches over the whole row */}
                        <Link
                          {...prefetchProps(exam.slug)}
                          className="decoration-2 underline-offset-4 after:absolute after:inset-0 after:content-[''] group-hover:underline"
                        >
                          {exam.title}
                        </Link>
                      </h3>
                      {days !== null && days <= SHOW_EXPIRY_WITHIN_DAYS && (
                        <span
                          className={cn(
                            "tnum shrink-0 text-sm",
                            days <= 2 ? "font-bold" : "text-muted-foreground"
                          )}
                        >
                          {expiryText(days)}
                        </span>
                      )}
                    </div>

                    <p className="tnum mt-0.5 flex flex-wrap gap-x-4 text-sm text-muted-foreground">
                      {!SUMMARY_HAS_COUNT.test(exam.formatSummary) && (
                        <span>{exam.questionCount} ข้อ</span>
                      )}
                      <span>{exam.formatSummary || MODE_LABEL[exam.mode]}</span>
                      {exam.level && <span>{exam.level}</span>}
                      {prog && (
                        <span className="font-semibold text-foreground">
                          {prog.ratio >= 1
                            ? "ตอบครบแล้ว"
                            : `ตอบแล้ว ${prog.done} จาก ${prog.total}`}
                        </span>
                      )}
                    </p>

                    <div className="relative z-10 -ml-3 mt-1.5 flex w-fit flex-wrap">
                      {exam.examPdfUrl && (
                        <Button variant="ghost" size="sm" asChild>
                          <a href={exam.examPdfUrl} target="_blank" rel="noopener noreferrer">
                            ข้อสอบ PDF
                          </a>
                        </Button>
                      )}
                      {exam.solutionsPdfUrl && (
                        <Button variant="ghost" size="sm" asChild>
                          <a href={exam.solutionsPdfUrl} target="_blank" rel="noopener noreferrer">
                            เฉลย PDF
                          </a>
                        </Button>
                      )}
                      <ShareButton slug={exam.slug} title={exam.title} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}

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
