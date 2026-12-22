
export interface ExamUiStrings {
  back: string;
  examPdf: string;
  solPdf: string;
  check: string;
  reset: string;
  cancel: string;
  showAllSol: string;
  hideAllSol: string;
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
  toSplitMode: string;
  splitCheckerHead: string;
  newTab: string;
  allPages: string;
  prev: string;
  next: string;
  jumpGrid: string;
  hideJumpGrid: string;
  of: string;
  archivedBanner: string;
  flagLabel: string;
  flaggedFilter: string;
  allFilter: string;
  editAnswers: string;
  yourAnswer: string;
  score: string;
  questionUnit: string;
  itemUnit: string;
  retryMissed: string;
  emptyFilter: string;
  showAllQuestions: string;
  part2Short: string;
}

export function getExamUiStrings(isEn: boolean): ExamUiStrings {
  return isEn
    ? {
        back: "All exams",
        examPdf: "Exam PDF",
        solPdf: "Solutions PDF",
        check: "Check answers",
        reset: "Reset",
        cancel: "Cancel",
        showAllSol: "Show all solutions",
        hideAllSol: "Hide all solutions",
        showSol: "Show solution",
        hideSol: "Hide solution",
        confirmReset: "Clear all saved answers?",
        confirmResetDesc:
          "Your answers and results for this exam will be removed from this device. This can't be undone.",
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
        splitShowSol: "Show solutions",
        splitHideSol: "Hide solutions",
        toFullMode: "Questions only",
        toSplitMode: "View with PDF",
        splitCheckerHead: "Answer sheet",
        newTab: "Open in new tab",
        allPages: "All",
        prev: "Prev",
        next: "Next",
        jumpGrid: "Question list",
        hideJumpGrid: "Hide question list",
        of: "of",
        archivedBanner:
          "This exam has expired. You can still take it here, but its PDFs were deleted.",
        flagLabel: "Flag question",
        flaggedFilter: "Flagged",
        allFilter: "All",
        editAnswers: "Edit answers",
        yourAnswer: "Your answer",
        score: "Score",
        questionUnit: "questions",
        itemUnit: "statements",
        retryMissed: "Retry missed",
        emptyFilter: "No questions match this filter.",
        showAllQuestions: "Show all",
        part2Short: "P2",
      }
    : {
        back: "ข้อสอบทั้งหมด",
        examPdf: "ข้อสอบ PDF",
        solPdf: "เฉลย PDF",
        check: "ตรวจคำตอบ",
        reset: "ล้างคำตอบ",
        cancel: "ยกเลิก",
        showAllSol: "แสดงเฉลยทุกข้อ",
        hideAllSol: "ซ่อนเฉลยทุกข้อ",
        showSol: "ดูเฉลย",
        hideSol: "ซ่อนเฉลย",
        confirmReset: "ล้างคำตอบทั้งหมด?",
        confirmResetDesc:
          "คำตอบและผลตรวจของชุดนี้จะหายไปจากเครื่องนี้ เรียกคืนไม่ได้",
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
        splitShowSol: "แสดงเฉลย",
        splitHideSol: "ซ่อนเฉลย",
        toFullMode: "ดูเป็นข้อ",
        toSplitMode: "ดูคู่กับ PDF",
        splitCheckerHead: "กระดาษคำตอบ",
        newTab: "เปิดแท็บใหม่",
        allPages: "ทั้งหมด",
        prev: "ก่อนหน้า",
        next: "ถัดไป",
        jumpGrid: "สารบัญข้อ",
        hideJumpGrid: "ซ่อนสารบัญข้อ",
        of: "จาก",
        archivedBanner:
          "ชุดนี้หมดอายุแล้ว ยังทำบนเว็บได้ แต่ไฟล์ PDF ถูกลบไปแล้ว",
        flagLabel: "ปักธงข้อนี้",
        flaggedFilter: "ปักธง",
        allFilter: "ทั้งหมด",
        editAnswers: "แก้ไขคำตอบ",
        yourAnswer: "ที่ตอบ",
        score: "คะแนน",
        questionUnit: "ข้อ",
        itemUnit: "ข้อย่อย",
        retryMissed: "ทำข้อที่ผิดใหม่",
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
