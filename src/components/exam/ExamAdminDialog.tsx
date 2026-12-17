"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Archive, Calendar, Check, Eye, EyeOff, KeyRound } from "lucide-react";
import type { ExamSummary } from "@/lib/types";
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
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const SESSION_KEY_STORAGE = "phatphummock888_admin_api_key";

interface ExamAdminDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  exams: ExamSummary[];
  onExamUpdated: (updated: ExamSummary) => void;
}

export function ExamAdminDialog({
  open,
  onOpenChange,
  exams,
  onExamUpdated,
}: ExamAdminDialogProps) {
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [draftDates, setDraftDates] = useState<Record<string, string>>({});
  const [busySlug, setBusySlug] = useState<string | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<ExamSummary | null>(null);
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

  const activeExams = useMemo(
    () => exams.filter((e) => !e.isArchived),
    [exams]
  );
  const archivedCount = useMemo(
    () => exams.filter((e) => e.isArchived).length,
    [exams]
  );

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
      onExamUpdated(updated);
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

  const handleArchiveRequest = (exam: ExamSummary) => {
    if (!apiKey.trim()) {
      setStatusMsg({ type: "err", text: "กรุณากรอก EXAM_API_KEY ก่อน" });
      return;
    }
    setArchiveTarget(exam);
  };

  const executeArchiveNow = async (exam: ExamSummary) => {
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
      onExamUpdated(updated);
      setStatusMsg({
        type: "ok",
        text: `ย้าย ${exam.slug} เข้าคลังเก็บและลบ PDF ถาวรแล้ว`,
      });
    } catch {
      setStatusMsg({ type: "err", text: "เชื่อมต่อ API ไม่สำเร็จ" });
    } finally {
      setBusySlug(null);
      setArchiveTarget(null);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="flex max-h-[85vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
          <DialogHeader className="border-b border-border px-5 py-4 pr-12 sm:px-6">
            <DialogTitle className="text-base font-semibold text-foreground">
              จัดการวันหมดอายุและคลังเก็บ
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-muted-foreground">
              ตั้งวันหมดอายุหรือย้ายชุดข้อสอบเข้าคลังเก็บ
              (เมื่อย้ายเข้าคลังเก็บ ระบบจะลบไฟล์ PDF ถาวรและคงไว้เฉพาะหน้าทำข้อสอบบนเว็บ)
            </DialogDescription>
          </DialogHeader>

          <div className="border-b border-border bg-muted/40 px-5 py-4 sm:px-6">
            <Label
              htmlFor="admin-api-key"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-foreground"
            >
              <KeyRound className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              <span>EXAM_API_KEY</span>
            </Label>
            <div className="flex items-center gap-2">
              <Input
                id="admin-api-key"
                type={showKey ? "text" : "password"}
                value={apiKey}
                onChange={(e) => persistApiKey(e.target.value)}
                placeholder="กรอกรหัส API Key สำหรับจัดการชุดข้อสอบ"
                autoComplete="off"
                className="font-mono-tabular h-9 flex-1 bg-card text-xs placeholder:font-sans"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setShowKey((v) => !v)}
                aria-label={showKey ? "ซ่อน API Key" : "แสดง API Key"}
                className="h-9 w-9 shrink-0 bg-card text-muted-foreground hover:text-foreground"
              >
                {showKey ? (
                  <EyeOff className="h-4 w-4" strokeWidth={1.5} />
                ) : (
                  <Eye className="h-4 w-4" strokeWidth={1.5} />
                )}
              </Button>
            </div>

            {statusMsg && (
              <div role="status" aria-live="polite" className="mt-3">
                <Alert
                  variant={statusMsg.type === "err" ? "destructive" : "default"}
                  className={
                    statusMsg.type === "ok"
                      ? "border-[var(--ok-border)] bg-[var(--ok-bg)] text-[var(--ok)]"
                      : "border-[var(--err-border)] bg-[var(--err-bg)]"
                  }
                >
                  <AlertDescription
                    className={
                      statusMsg.type === "ok"
                        ? "text-xs font-medium text-[var(--ok)]"
                        : "text-xs font-medium"
                    }
                  >
                    {statusMsg.text}
                  </AlertDescription>
                </Alert>
              </div>
            )}
          </div>

          <div className="flex-1 divide-y divide-border overflow-y-auto px-5 sm:px-6">
            {activeExams.length === 0 ? (
              <div className="py-10 text-center text-sm text-muted-foreground">
                ไม่มีชุดข้อสอบที่เปิดใช้งานอยู่ในขณะนี้
              </div>
            ) : (
              activeExams.map((exam) => (
                <div key={exam.slug} className="py-4">
                  <div className="mb-2.5 flex items-baseline justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-foreground">
                        {exam.title}
                      </div>
                      <div className="font-mono-tabular text-xs text-muted-foreground">
                        {exam.slug}
                      </div>
                    </div>
                    <span className="font-mono-tabular shrink-0 text-xs text-muted-foreground">
                      {exam.date}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Label
                      htmlFor={`exp-${exam.slug}`}
                      className="inline-flex items-center gap-1.5 text-xs font-normal text-muted-foreground"
                    >
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>วันหมดอายุ</span>
                    </Label>
                    <Input
                      id={`exp-${exam.slug}`}
                      type="date"
                      value={draftDates[exam.slug] || ""}
                      onChange={(e) =>
                        setDraftDates((prev) => ({
                          ...prev,
                          [exam.slug]: e.target.value,
                        }))
                      }
                      className="font-mono-tabular h-8 w-auto bg-card px-2 text-xs"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busySlug === exam.slug}
                      onClick={() => handleSaveExpiry(exam.slug)}
                      className="h-8 gap-1.5 text-xs"
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                      <span>บันทึก</span>
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      disabled={busySlug === exam.slug}
                      onClick={() => handleArchiveRequest(exam)}
                      className="h-8 gap-1.5 border border-[var(--err-border)] text-xs sm:ml-auto"
                    >
                      <Archive className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                      <span>ย้ายเข้าคลังเก็บ</span>
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="flex items-center justify-between border-t border-border bg-muted/40 px-5 py-3 text-xs text-muted-foreground sm:px-6">
            <span>
              ใช้งานอยู่ {activeExams.length} ชุด · คลังเก็บ {archivedCount} ชุด
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="h-7 px-2.5 text-xs"
            >
              ปิด
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(archiveTarget)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setArchiveTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              ย้าย &ldquo;{archiveTarget?.title}&rdquo; เข้าคลังเก็บ (Archive)?
            </AlertDialogTitle>
            <AlertDialogDescription>
              ไฟล์ PDF ข้อสอบและเฉลยจะถูกลบถาวร เหลือเฉพาะหน้าทำข้อสอบบนเว็บเท่านั้น
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>ยกเลิก</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => archiveTarget && executeArchiveNow(archiveTarget)}
            >
              ย้ายเข้าคลังเก็บ
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
