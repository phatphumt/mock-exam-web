import type { ExamDetail } from "@/lib/types";

export interface ExamUiStrings {
  back: string;
  examPdf: string;
  solPdf: string;
  check: string;
  reset: string;
  cancel: string;
  showAllSol: string;
  hideAllSol: string;
  hideResults: string;
  showSol: string;
  hideSol: string;
  confirmReset: string;
  confirmResetDesc: string;
  ptsUnit: string;
  answered: string;
  scoreLabel: string;
  correctLabel: string;
  partialLabel: string;
  wrongLabel: string;
  unansweredLabel: string;
  keyPrefix: string;
  splitShowExam: string;
  splitHideExam: string;
  splitShowSol: string;
  splitHideSol: string;
  toFullMode: string;
  toFullModeShort: string;
  toSplitMode: string;
  toSplitModeShort: string;
  splitExamHead: string;
  splitSolHead: string;
  splitCheckerHead: string;
  newTab: string;
  omrInProgress: string;
  omrReady: string;
  allPages: string;
  prev: string;
  next: string;
  jumpGrid: string;
  of: string;
  archivedBanner: string;
  flagLabel: string;
  flaggedFilter: string;
  allFilter: string;
  reviewLocked: string;
  editAnswers: string;
  retryMissed: string;
  emptyFilter: string;
  showAllQuestions: string;
  part2Short: string;
}

export function getExamUiStrings(isEn: boolean): ExamUiStrings {
  return isEn
    ? {
        back: "Archive",
        examPdf: "Exam PDF",
        solPdf: "Solutions PDF",
        check: "Check answers",
        reset: "Reset",
        cancel: "Cancel",
        showAllSol: "Show all solutions",
        hideAllSol: "Hide all solutions",
        hideResults: "Hide results",
        showSol: "View solution",
        hideSol: "Hide solution",
        confirmReset: "Clear all saved answers?",
        confirmResetDesc:
          "All recorded answers and grading results for this exam will be cleared.",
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
        toFullModeShort: "Full",
        toSplitMode: "PDF split",
        toSplitModeShort: "PDF",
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
        flagLabel: "Flag question",
        flaggedFilter: "Flagged",
        allFilter: "All",
        reviewLocked: "Review mode · Locked",
        editAnswers: "Edit answers",
        retryMissed: "Retry missed",
        emptyFilter: "No questions match this filter.",
        showAllQuestions: "Show all",
        part2Short: "P2",
      }
    : {
        back: "คลังข้อสอบ",
        examPdf: "ข้อสอบ PDF",
        solPdf: "เฉลย PDF",
        check: "ตรวจคำตอบ",
        reset: "ล้างคำตอบ",
        cancel: "ยกเลิก",
        showAllSol: "แสดงเฉลยทุกข้อ",
        hideAllSol: "ซ่อนเฉลยทุกข้อ",
        hideResults: "ซ่อนผลตรวจ",
        showSol: "ดูคำอธิบายเฉลย",
        hideSol: "ซ่อนคำอธิบายเฉลย",
        confirmReset: "ต้องการล้างคำตอบทั้งหมดหรือไม่?",
        confirmResetDesc:
          "คำตอบทั้งหมดและผลตรวจของข้อสอบชุดนี้จะถูกล้างออกจากเครื่อง",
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
        toFullModeShort: "คำถามเต็ม",
        toSplitMode: "โหมดแบ่งหน้าจอ PDF",
        toSplitModeShort: "PDF",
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
        flagLabel: "ปักธงข้อนี้",
        flaggedFilter: "ปักธง",
        allFilter: "ทั้งหมด",
        reviewLocked: "โหมดตรวจทาน · ล็อกคำตอบแล้ว",
        editAnswers: "แก้ไขคำตอบ",
        retryMissed: "ลองทำเฉพาะข้อที่ผิด",
        emptyFilter: "ไม่มีข้อที่ตรงกับตัวกรองนี้",
        showAllQuestions: "แสดงทุกข้อ",
        part2Short: "P2",
      };
}

const SUP_MAP: Record<string, string> = {
  "0": "⁰",
  "1": "¹",
  "2": "²",
  "3": "³",
  "4": "⁴",
  "5": "⁵",
  "6": "⁶",
  "7": "⁷",
  "8": "⁸",
  "9": "⁹",
  "-": "⁻",
  "+": "⁺",
  T: "ᵀ",
  n: "ⁿ",
};

const SUB_MAP: Record<string, string> = {
  "0": "₀",
  "1": "₁",
  "2": "₂",
  "3": "₃",
  "4": "₄",
  "5": "₅",
  "6": "₆",
  "7": "₇",
  "8": "₈",
  "9": "₉",
};

export function formatSelectOption(opt: string): string {
  return opt
    .replace(/\^\{?(-?[0-9Tn]+)\}?/g, (_, s: string) =>
      s
        .split("")
        .map((ch) => SUP_MAP[ch] || ch)
        .join("")
    )
    .replace(/_\{?([0-9]+)\}?/g, (_, s: string) =>
      s
        .split("")
        .map((ch) => SUB_MAP[ch] || ch)
        .join("")
    );
}

export function getExamTitleForNav(exam: ExamDetail): string {
  return exam.title;
}
