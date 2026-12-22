"use client";

import React, { useEffect, useMemo, useState } from "react";
import { m, type Variants } from "motion/react";
import type { ExamSummary } from "@/lib/types";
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
import { PinBoxes, SHAKE_MS, usePinEntry } from "../PinEntry";

// Each state lists every value: Motion sends any that are missing back to "hidden"
const pinPanel: Variants = {
  hidden: { opacity: 1, x: 0 },
  typing: { opacity: 1, x: 0 },
  checking: { opacity: 1, x: 0 },
  wrong: { opacity: 1, x: [0, -16, 14, -10, 7, -3, 0], transition: { duration: SHAKE_MS / 1000 } },
  open: { opacity: 0, x: 0, transition: { delay: 0.5, duration: 0.2 } },
};

interface ExamAdminDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  exams: ExamSummary[];
  onExamUpdated: (updated: ExamSummary) => void;
}

function archivedText(exam: ExamSummary): string {
  return `ย้าย ${exam.title} เข้าคลังเก็บและลบ PDF แล้ว`;
}

function ManagePin({ onOpen }: { onOpen: () => void }) {
  const entry = usePinEntry({ manage: true, onOpen });
  return (
    <m.div
      variants={pinPanel}
      initial="hidden"
      animate={entry.phase}
      className="mx-auto w-full max-w-sm px-6 pb-6 pt-8"
    >
      <p className="mb-4 font-semibold">ใส่ PIN เพื่อจัดการข้อสอบ</p>
      <PinBoxes {...entry} />
    </m.div>
  );
}

export function ExamAdminDialog({
  open,
  onOpenChange,
  exams,
  onExamUpdated,
}: ExamAdminDialogProps) {
  // The server decides; this only picks what to show. A 401 brings the PIN back.
  const [canManage, setCanManage] = useState(false);
  const [draftDates, setDraftDates] = useState<Record<string, string>>({});
  const [busySlug, setBusySlug] = useState<string | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<ExamSummary | null>(null);
  const [statusMsg, setStatusMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  useEffect(() => {
    const initialDates: Record<string, string> = {};
    for (const exam of exams) {
      initialDates[exam.slug] = exam.expiresAt
        ? exam.expiresAt.slice(0, 10)
        : "";
    }
    setDraftDates(initialDates);
  }, [exams]);

  const managedExams = useMemo(() => exams.filter((e) => !e.isArchived), [exams]);

  const showError = (res: Response, fallback: string) => {
    if (res.status === 401) {
      setCanManage(false);
      setStatusMsg(null);
    } else {
      setStatusMsg({ type: "err", text: fallback });
    }
  };

  const handleSaveExpiry = async (exam: ExamSummary) => {
    const { slug } = exam;
    setBusySlug(slug);
    setStatusMsg(null);
    try {
      const val = (draftDates[slug] || "").trim();
      const res = await fetch(`/api/exams/${encodeURIComponent(slug)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expiresAt: val || null }),
      });
      if (!res.ok) {
        showError(res, "อัปเดตวันหมดอายุไม่สำเร็จ");
        return;
      }
      const updated = (await res.json()).exam as ExamSummary;
      onExamUpdated(updated);
      setStatusMsg({
        type: "ok",
        text: updated.isArchived
          ? archivedText(updated)
          : val
            ? `ตั้งวันหมดอายุ ${exam.title} เป็น ${val} แล้ว`
            : `ล้างวันหมดอายุของ ${exam.title} แล้ว`,
      });
    } catch {
      setStatusMsg({ type: "err", text: "เชื่อมต่อ API ไม่สำเร็จ" });
    } finally {
      setBusySlug(null);
    }
  };

  const executeArchiveNow = async (exam: ExamSummary) => {
    setBusySlug(exam.slug);
    setStatusMsg(null);
    try {
      const res = await fetch(
        `/api/exams/${encodeURIComponent(exam.slug)}/archive`,
        { method: "POST" }
      );
      if (!res.ok) {
        showError(res, "ย้ายเข้าคลังเก็บไม่สำเร็จ");
        return;
      }
      const updated = (await res.json()).exam as ExamSummary;
      onExamUpdated(updated);
      setStatusMsg({
        type: "ok",
        text: archivedText(updated),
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
        <DialogContent className="flex max-h-[88vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
          <DialogHeader className="px-6 pt-6">
            <DialogTitle>จัดการข้อสอบ</DialogTitle>
            <DialogDescription>
              ชุดที่หมดอายุหรือย้ายเข้าคลังเก็บจะถูกลบ PDF ถาวร
            </DialogDescription>
          </DialogHeader>

          {canManage ? (
            <>
              <div className="mt-4 border-b-2 border-foreground px-6">
                {statusMsg && (
                  <p
                    role={statusMsg.type === "err" ? "alert" : "status"}
                    className={
                      statusMsg.type === "err"
                        ? "pb-4 text-sm font-semibold text-err"
                        : "pb-4 text-sm font-semibold"
                    }
                  >
                    {statusMsg.text}
                  </p>
                )}
              </div>

              <ul className="flex-1 divide-y divide-border overflow-y-auto px-6">
                {managedExams.length === 0 ? (
                  <li className="py-10">ไม่มีข้อสอบที่ต้องจัดการ</li>
                ) : (
                  managedExams.map((exam) => {
                    const busy = busySlug === exam.slug;
                    return (
                      <li key={exam.slug} className="py-5">
                        <div className="mb-3">
                          <h3 className="text-base font-bold leading-snug">{exam.title}</h3>
                          <p className="text-muted-foreground">
                            {exam.slug}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                          <div className="flex items-center gap-2">
                            <Label htmlFor={`exp-${exam.slug}`}>หมดอายุ</Label>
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
                              className="tnum h-9 w-auto"
                            />
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={busy}
                              onClick={() => handleSaveExpiry(exam)}
                            >
                              บันทึก
                            </Button>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={busy}
                            onClick={() => setArchiveTarget(exam)}
                            className="-ml-3 sm:ml-auto"
                          >
                            ย้ายเข้าคลังเก็บ
                          </Button>
                        </div>
                      </li>
                    );
                  })
                )}
              </ul>
            </>
          ) : (
            <ManagePin onOpen={() => setCanManage(true)} />
          )}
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
            <AlertDialogTitle>ย้าย “{archiveTarget?.title}” เข้าคลังเก็บ?</AlertDialogTitle>
            <AlertDialogDescription>
              PDF ข้อสอบและเฉลยจะถูกลบถาวร กู้คืนไม่ได้ แต่ยังทำบนเว็บได้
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
