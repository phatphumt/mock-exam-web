"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  Archive,
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  Clock,
  Code2,
  FileText,
  KeyRound,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type { ExamSummary } from "@/lib/types";
import {
  AnimatedAccordion,
  EASE_OUT,
  SPRING_SNAPPY,
} from "./MotionPrimitives";

interface ExamCatalogProps {
  initialExams: ExamSummary[];
}

interface ProgressInfo {
  done: number;
  total: number;
  label: string;
  ratio: number;
}

const SESSION_KEY_STORAGE = "phatphummock888_admin_api_key";

export function ExamCatalog({ initialExams }: ExamCatalogProps) {
  const [exams, setExams] = useState<ExamSummary[]>(initialExams);
  const [search, setSearch] = useState("");
  const [activeSubject, setActiveSubject] = useState("All");
  const [viewMode, setViewMode] = useState<"active" | "archived">("active");
  const [progressMap, setProgressMap] = useState<Record<string, ProgressInfo>>(
    {}
  );

  // Admin / Expiry manager state
  const [manageOpen, setManageOpen] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [draftDates, setDraftDates] = useState<Record<string, string>>({});
  const [busySlug, setBusySlug] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  useEffect(() => {
    try {
      const savedKey = sessionStorage.getItem(SESSION_KEY_STORAGE);
      if (savedKey) setApiKey(savedKey);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const initialDates: Record<string, string> = {};
    for (const exam of exams) {
      initialDates[exam.slug] = exam.expiresAt
        ? exam.expiresAt.slice(0, 10)
        : "";
    }
    setDraftDates(initialDates);
  }, [exams]);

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
                ? `${count} / ${denom} ข้อย่อย`
                : `${count} / ${exam.questionCount}`,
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

  const persistApiKey = (val: string) => {
    setApiKey(val);
    try {
      if (val.trim()) sessionStorage.setItem(SESSION_KEY_STORAGE, val.trim());
      else sessionStorage.removeItem(SESSION_KEY_STORAGE);
    } catch {
      // ignore
    }
  };

  const handleSaveExpiry = async (slug: string) => {
    if (!apiKey.trim()) {
      setStatusMsg({ type: "err", text: "กรุณากรอก EXAM_API_KEY ก่อน" });
      return;
    }
    setBusySlug(slug);
    setStatusMsg(null);
    try {
      const val = (draftDates[slug] || "").trim();
      const res = await fetch(`/api/exams/${encodeURIComponent(slug)}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey.trim(),
        },
        body: JSON.stringify({ expiresAt: val || null }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({
          type: "err",
          text: data.error || "อัปเดตวันหมดอายุไม่สำเร็จ",
        });
        return;
      }
      const updated = data.exam as ExamSummary;
      setExams((prev) =>
        prev.map((e) => (e.slug === slug ? { ...e, ...updated } : e))
      );
      setStatusMsg({
        type: "ok",
        text: updated.isArchived
          ? `ย้าย ${slug} เข้าคลังเก็บและลบ PDF ถาวรแล้ว`
          : val
            ? `ตั้งวันหมดอายุ ${slug} เป็น ${val} แล้ว`
            : `ล้างวันหมดอายุของ ${slug} แล้ว`,
      });
    } catch {
      setStatusMsg({ type: "err", text: "เชื่อมต่อ API ไม่สำเร็จ" });
    } finally {
      setBusySlug(null);
    }
  };

  const handleArchiveNow = async (exam: ExamSummary) => {
    if (!apiKey.trim()) {
      setStatusMsg({ type: "err", text: "กรุณากรอก EXAM_API_KEY ก่อน" });
      return;
    }
    const ok = window.confirm(
      `ย้าย "${exam.title}" เข้าคลังเก็บ (Archive) ทันที?\nไฟล์ PDF ข้อสอบและเฉลยจะถูกลบถาวร เหลือเฉพาะหน้าทำข้อสอบบนเว็บ`
    );
    if (!ok) return;

    setBusySlug(exam.slug);
    setStatusMsg(null);
    try {
      const res = await fetch(
        `/api/exams/${encodeURIComponent(exam.slug)}/archive`,
        {
          method: "POST",
          headers: { "x-api-key": apiKey.trim() },
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({
          type: "err",
          text: data.error || "ย้ายเข้าคลังเก็บไม่สำเร็จ",
        });
        return;
      }
      const updated = data.exam as ExamSummary;
      setExams((prev) =>
        prev.map((e) => (e.slug === exam.slug ? { ...e, ...updated } : e))
      );
      setStatusMsg({
        type: "ok",
        text: `ย้าย ${exam.slug} เข้าคลังเก็บและลบ PDF ถาวรแล้ว`,
      });
    } catch {
      setStatusMsg({ type: "err", text: "เชื่อมต่อ API ไม่สำเร็จ" });
    } finally {
      setBusySlug(null);
    }
  };

  return (
    <main className="mx-auto max-w-[800px] px-4 py-8 pb-16 sm:px-6 sm:py-12">
      {/* Page Header */}
      <motion.header
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, ease: EASE_OUT }}
        className="mb-6 flex flex-wrap items-center justify-between gap-4"
      >
        <div className="flex items-baseline gap-3">
          <h1 className="m-0 text-2xl font-medium leading-tight tracking-[-0.015em] text-[var(--ink)]">
            phatphummock888
          </h1>
          <motion.span
            key={`${viewMode}-${filtered.length}`}
            initial={{ opacity: 0, y: -3 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: EASE_OUT }}
            className="font-mono-tabular text-xs text-[var(--muted)]"
          >
            {filtered.length} ชุดข้อสอบ
          </motion.span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setManageOpen((v) => !v)}
            className={`inline-flex h-8 cursor-pointer items-center gap-2 rounded-md px-2.5 text-sm font-normal transition-colors duration-150 ${
              manageOpen
                ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                : "text-[var(--secondary)] hover:bg-[var(--surface)] hover:text-[var(--ink)]"
            }`}
          >
            <SlidersHorizontal
              className={`h-4 w-4 ${manageOpen ? "text-[var(--accent)]" : "text-[var(--muted)]"}`}
              strokeWidth={1.5}
            />
            <span>จัดการ</span>
          </button>

          <Link
            href="/api-docs"
            className="inline-flex h-8 items-center gap-2 rounded-md px-2.5 text-sm font-normal text-[var(--secondary)] no-underline transition-colors duration-150 hover:bg-[var(--surface)] hover:text-[var(--ink)]"
          >
            <Code2 className="h-4 w-4 text-[var(--muted)]" strokeWidth={1.5} />
            <span>API</span>
          </Link>
        </div>
      </motion.header>

      {/* Active / Archive Switcher */}
      <div className="mb-4 flex items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Exam status view"
          className="inline-flex items-center gap-1 rounded-lg bg-[var(--surface)] p-1"
        >
          {(
            [
              { id: "active", label: "ข้อสอบปัจจุบัน", count: activeCount },
              {
                id: "archived",
                label: "คลังเก็บ (Web only)",
                count: archivedCount,
              },
            ] as const
          ).map((tab) => {
            const active = viewMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setViewMode(tab.id)}
                className={`relative inline-flex h-8 cursor-pointer items-center gap-2 rounded-md px-3 text-sm font-medium transition-colors duration-150 ${
                  active
                    ? "text-[var(--ink)]"
                    : "text-[var(--secondary)] hover:text-[var(--ink)]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="view-mode-indicator"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-md bg-[var(--paper)] shadow-[var(--shadow-sm)]"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
                <span className="font-mono-tabular relative z-10 text-xs text-[var(--muted)]">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Collapsible Manage API Key & Status Bar */}
      <AnimatedAccordion open={manageOpen}>
        <section className="mb-4 rounded-xl border border-[var(--hairline)] bg-[var(--paper)] p-4 shadow-[var(--shadow-sm)]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <KeyRound
                className="h-4 w-4 shrink-0 text-[var(--muted)]"
                strokeWidth={1.5}
              />
              <input
                type="password"
                value={apiKey}
                onChange={(e) => persistApiKey(e.target.value)}
                placeholder="ใส่ EXAM_API_KEY เพื่อตั้งวันหมดอายุหรือย้ายเข้าคลังเก็บ"
                autoComplete="off"
                className="font-mono-tabular h-9 w-full rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3 text-xs text-[var(--ink)] placeholder:font-sans placeholder:text-[var(--muted)] outline-none focus:border-[var(--accent)] focus:bg-[var(--paper)]"
              />
            </div>
            <span className="text-xs text-[var(--muted)]">
              เมื่อครบวันหมดอายุ ระบบจะย้ายเข้าคลังเก็บและลบ PDF ถาวร
            </span>
          </div>
          {statusMsg && (
            <div
              className={`mt-2 text-xs font-medium ${
                statusMsg.type === "ok"
                  ? "text-[var(--ok)]"
                  : "text-[var(--err)]"
              }`}
            >
              {statusMsg.text}
            </div>
          )}
        </section>
      </AnimatedAccordion>

      {/* Unified Academic Ledger Sheet */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.36, delay: 0.04, ease: EASE_OUT }}
        className="overflow-hidden rounded-2xl border border-[var(--hairline)] bg-[var(--paper)] shadow-[var(--shadow-sm)]"
      >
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
            <AnimatePresence>
              {search && (
                <motion.button
                  type="button"
                  aria-label="Clear search"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ duration: 0.14 }}
                  onClick={() => setSearch("")}
                  className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded text-[var(--muted)] transition-colors duration-150 hover:text-[var(--ink)]"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </motion.button>
              )}
            </AnimatePresence>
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
                  className={`relative h-8 cursor-pointer rounded-md px-3 text-sm font-medium transition-colors duration-150 ${
                    active
                      ? "text-[var(--ink)]"
                      : "text-[var(--secondary)] hover:text-[var(--ink)]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="subject-tab-indicator"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 rounded-md bg-[var(--paper)] shadow-[var(--shadow-sm)]"
                    />
                  )}
                  <span className="relative z-10">
                    {subj === "All" ? "ทั้งหมด" : subj}
                  </span>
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
          <AnimatePresence mode="popLayout" initial={false}>
            {filtered.length === 0 ? (
              <motion.div
                key={`empty-${viewMode}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="px-6 py-12 text-center text-sm text-[var(--muted)]"
              >
                {viewMode === "archived"
                  ? "ยังไม่มีข้อสอบในคลังเก็บ"
                  : "ไม่พบข้อสอบที่ตรงกับคำค้นหา"}
              </motion.div>
            ) : (
              filtered.map((exam, idx) => {
                const prog = progressMap[exam.slug];
                const metaParts = [
                  exam.subject,
                  exam.level,
                  exam.formatSummary || exam.summary,
                ].filter(Boolean);

                return (
                  <motion.article
                    key={exam.slug}
                    layout="position"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.985 }}
                    transition={{
                      duration: 0.28,
                      delay: Math.min(idx, 7) * 0.035,
                      ease: EASE_OUT,
                      layout: SPRING_SNAPPY,
                    }}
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

                    {/* Row 2: Quiet inline metadata + expiry/archive status + progress */}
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

                      {!exam.isArchived && exam.expiresAt && (
                        <span className="inline-flex items-center gap-1.5 pl-1 font-mono-tabular text-xs text-[var(--warn)]">
                          <Clock className="h-3.5 w-3.5" strokeWidth={1.5} />
                          <span>หมดอายุ {exam.expiresAt.slice(0, 10)}</span>
                        </span>
                      )}

                      {exam.isArchived && (
                        <span className="inline-flex items-center gap-1.5 pl-1 text-xs text-[var(--muted)]">
                          <Archive className="h-3.5 w-3.5" strokeWidth={1.5} />
                          <span>เฉพาะทำบนเว็บ · ลบ PDF ถาวรแล้ว</span>
                        </span>
                      )}

                      {prog && (
                        <span className="inline-flex items-center gap-2 pl-2">
                          <span
                            aria-hidden="true"
                            className="h-1 w-12 overflow-hidden rounded-sm bg-[var(--surface)]"
                          >
                            <motion.span
                              initial={{ scaleX: 0 }}
                              animate={{ scaleX: prog.ratio }}
                              transition={{
                                duration: 0.55,
                                delay: 0.15,
                                ease: EASE_OUT,
                              }}
                              className="block h-full origin-left bg-[var(--accent)]"
                            />
                          </span>
                          <span className="font-mono-tabular text-xs font-medium text-[var(--accent)]">
                            {prog.label}
                          </span>
                        </span>
                      )}
                    </div>

                    {/* Row 3: Primary spring button + PDF links (hidden permanently once archived) */}
                    <div className="flex flex-wrap items-center gap-4 sm:pl-9">
                      <motion.div
                        whileHover={{ y: -1 }}
                        whileTap={{ scale: 0.97 }}
                        transition={SPRING_SNAPPY}
                      >
                        <Link
                          href={`/exams/${exam.slug}`}
                          className="group inline-flex h-9 items-center gap-2 rounded-lg bg-[var(--ink)] px-4 text-sm font-medium text-white no-underline transition-colors duration-150 hover:bg-[var(--accent)]"
                        >
                          <span>ทำข้อสอบ</span>
                          <ArrowRight
                            className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                            strokeWidth={1.5}
                          />
                        </Link>
                      </motion.div>

                      {!exam.isArchived && (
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
                      )}
                    </div>

                    {/* Inline Manage Expiry / Archive Controls */}
                    {manageOpen && !exam.isArchived && (
                      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--hairline)] pt-3 sm:ml-9">
                        <Calendar
                          className="h-4 w-4 text-[var(--muted)]"
                          strokeWidth={1.5}
                        />
                        <label
                          htmlFor={`exp-${exam.slug}`}
                          className="text-xs text-[var(--secondary)]"
                        >
                          วันหมดอายุ:
                        </label>
                        <input
                          id={`exp-${exam.slug}`}
                          type="date"
                          value={draftDates[exam.slug] || ""}
                          onChange={(e) =>
                            setDraftDates((prev) => ({
                              ...prev,
                              [exam.slug]: e.target.value,
                            }))
                          }
                          className="font-mono-tabular h-8 rounded-md border border-[var(--border)] bg-[var(--paper)] px-2 text-xs text-[var(--ink)] outline-none focus:border-[var(--accent)]"
                        />
                        <button
                          type="button"
                          disabled={busySlug === exam.slug}
                          onClick={() => handleSaveExpiry(exam.slug)}
                          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--paper)] px-2.5 text-xs font-medium text-[var(--ink)] transition-colors duration-150 hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-50"
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                          <span>บันทึก</span>
                        </button>
                        <button
                          type="button"
                          disabled={busySlug === exam.slug}
                          onClick={() => handleArchiveNow(exam)}
                          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-[var(--err-border)] bg-[var(--err-bg)] px-2.5 text-xs font-medium text-[var(--err)] transition-colors duration-150 hover:bg-[var(--err)] hover:text-white disabled:opacity-50"
                        >
                          <Archive className="h-3.5 w-3.5" strokeWidth={1.5} />
                          <span>ย้ายเข้าคลังเก็บ (ลบ PDF ถาวร)</span>
                        </button>
                      </div>
                    )}
                  </motion.article>
                );
              })
            )}
          </AnimatePresence>
        </div>
      </motion.section>
    </main>
  );
}
