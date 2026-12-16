"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Code2,
  FileText,
  Search,
  X,
} from "lucide-react";
import type { ExamSummary } from "@/lib/types";

interface ExamCatalogProps {
  initialExams: ExamSummary[];
}

interface ProgressInfo {
  done: number;
  total: number;
  label: string;
  ratio: number;
}

export function ExamCatalog({ initialExams }: ExamCatalogProps) {
  const [search, setSearch] = useState("");
  const [activeSubject, setActiveSubject] = useState("All");
  const [progressMap, setProgressMap] = useState<Record<string, ProgressInfo>>(
    {}
  );

  useEffect(() => {
    const next: Record<string, ProgressInfo> = {};
    for (const exam of initialExams) {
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
                ? `${count} / ${denom} ข้อย่อย`
                : `${count} / ${exam.questionCount}`,
          };
        }
      } catch {
        // Ignore malformed localStorage entries
      }
    }
    setProgressMap(next);
  }, [initialExams]);

  const subjects = useMemo(() => {
    const unique = Array.from(
      new Set(initialExams.map((e) => e.subject).filter(Boolean))
    );
    return ["All", ...unique];
  }, [initialExams]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return initialExams.filter((exam) => {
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
  }, [initialExams, activeSubject, search]);

  return (
    <main className="mx-auto max-w-[800px] px-4 py-8 pb-16 sm:px-6 sm:py-12">
      {/* Page Header */}
      <header className="mb-6 flex items-baseline justify-between gap-4">
        <div className="flex items-baseline gap-3">
          <h1 className="m-0 text-2xl font-medium leading-tight tracking-[-0.015em] text-[var(--ink)]">
            Mock Exam Archive
          </h1>
          <span className="font-mono-tabular text-xs text-[var(--muted)]">
            {filtered.length} ชุดข้อสอบ
          </span>
        </div>

        <Link
          href="/api-docs"
          className="inline-flex h-8 items-center gap-2 rounded-md px-2 text-sm font-normal text-[var(--secondary)] no-underline transition-colors duration-150 hover:bg-[var(--surface)] hover:text-[var(--ink)]"
        >
          <Code2 className="h-4 w-4 text-[var(--muted)]" strokeWidth={1.5} />
          <span>API</span>
        </Link>
      </header>

      {/* Unified Academic Ledger Sheet */}
      <section className="overflow-hidden rounded-2xl border border-[var(--hairline)] bg-[var(--paper)] shadow-[var(--shadow-sm)]">
        {/* Filter & Search Toolbar */}
        <div className="flex flex-col gap-3 border-b border-[var(--hairline)] p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]"
              strokeWidth={1.5}
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาข้อสอบหรือหัวข้อ"
              autoComplete="off"
              className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] pl-9 pr-8 text-sm text-[var(--ink)] placeholder:text-[var(--muted)] outline-none transition-[background-color,border-color] duration-150 focus:border-[var(--accent)] focus:bg-[var(--paper)]"
            />
            {search && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearch("")}
                className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded text-[var(--muted)] transition-colors duration-150 hover:text-[var(--ink)]"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            )}
          </div>

          <div
            role="tablist"
            aria-label="Filter by subject"
            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[var(--surface)] p-1"
          >
            {subjects.map((subj) => {
              const active = subj === activeSubject;
              return (
                <button
                  key={subj}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveSubject(subj)}
                  className={`h-8 cursor-pointer rounded-md px-3 text-sm font-medium transition-[background-color,color,box-shadow] duration-150 ${
                    active
                      ? "bg-[var(--paper)] text-[var(--ink)] shadow-[var(--shadow-sm)]"
                      : "text-[var(--secondary)] hover:text-[var(--ink)]"
                  }`}
                >
                  {subj === "All" ? "ทั้งหมด" : subj}
                </button>
              );
            })}
          </div>
        </div>

        {/* Ruled Exam Rows */}
        <div
          className="divide-y divide-[var(--hairline)]"
          aria-live="polite"
        >
          {filtered.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-[var(--muted)]">
              ไม่พบข้อสอบที่ตรงกับคำค้นหา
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
                <article
                  key={exam.slug}
                  className="p-5 transition-colors duration-150 hover:bg-[var(--surface-subtle)] sm:px-6 sm:py-6"
                >
                  {/* Row 1: Index + Title (left) | Aligned Date (right) */}
                  <div className="mb-2 flex items-start justify-between gap-6">
                    <div className="flex min-w-0 items-baseline gap-3">
                      <span className="font-mono-tabular hidden w-6 shrink-0 text-xs text-[var(--muted)] sm:inline">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <h2 className="m-0 text-base font-medium leading-snug text-[var(--ink)]">
                        <Link
                          href={`/exams/${exam.slug}`}
                          className="text-[var(--ink)] no-underline transition-colors duration-150 hover:text-[var(--accent)]"
                        >
                          {exam.title}
                        </Link>
                      </h2>
                    </div>

                    <time
                      dateTime={exam.date}
                      className="font-mono-tabular shrink-0 pt-0.5 text-xs text-[var(--muted)]"
                    >
                      {exam.date}
                    </time>
                  </div>

                  {/* Row 2: Quiet inline metadata + inline hairline progress */}
                  <div className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--secondary)] sm:pl-9">
                    {metaParts.map((part, i) => (
                      <React.Fragment key={i}>
                        {i > 0 && (
                          <span
                            aria-hidden="true"
                            className="text-[var(--muted)]"
                          >
                            ·
                          </span>
                        )}
                        <span>{part}</span>
                      </React.Fragment>
                    ))}

                    {prog && (
                      <span className="inline-flex items-center gap-2 pl-2">
                        <span
                          aria-hidden="true"
                          className="h-1 w-12 overflow-hidden rounded-sm bg-[var(--surface)]"
                        >
                          <span
                            className="block h-full origin-left bg-[var(--accent)]"
                            style={{ transform: `scaleX(${prog.ratio})` }}
                          />
                        </span>
                        <span className="font-mono-tabular text-xs font-medium text-[var(--accent)]">
                          {prog.label}
                        </span>
                      </span>
                    )}
                  </div>

                  {/* Row 3: One primary button + quiet document icon links */}
                  <div className="flex flex-wrap items-center gap-4 sm:pl-9">
                    <Link
                      href={`/exams/${exam.slug}`}
                      className="inline-flex h-9 items-center gap-2 rounded-lg bg-[var(--ink)] px-4 text-sm font-medium text-white no-underline transition-[background-color,transform] duration-150 hover:bg-[var(--accent)] active:scale-[0.985]"
                    >
                      <span>ทำข้อสอบ</span>
                      <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                    </Link>

                    <div className="flex items-center gap-4">
                      {exam.examPdfUrl && (
                        <a
                          href={exam.examPdfUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-9 items-center gap-2 text-sm text-[var(--secondary)] no-underline transition-colors duration-150 hover:text-[var(--accent)]"
                        >
                          <FileText
                            className="h-4 w-4 text-[var(--muted)]"
                            strokeWidth={1.5}
                          />
                          <span>ข้อสอบ PDF</span>
                        </a>
                      )}
                      {exam.solutionsPdfUrl && (
                        <a
                          href={exam.solutionsPdfUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-9 items-center gap-2 text-sm text-[var(--secondary)] no-underline transition-colors duration-150 hover:text-[var(--accent)]"
                        >
                          <BookOpen
                            className="h-4 w-4 text-[var(--muted)]"
                            strokeWidth={1.5}
                          />
                          <span>เฉลย PDF</span>
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </section>
    </main>
  );
}
