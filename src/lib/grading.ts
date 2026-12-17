import type { ExamDetail, Part1Question, Part2Field, Part2Problem } from "./types";

export type AnswerMap = Record<string, string | number>;

export function getMcqAnswer(answers: AnswerMap, num: number): string | number | undefined {
  if (answers[String(num)] !== undefined) return answers[String(num)];
  if (answers[`q${num}`] !== undefined) return answers[`q${num}`];
  return undefined;
}

export function checkPart2Field(field: Part2Field, raw: string | number | undefined): boolean {
  const val = String(raw ?? "").trim();
  if (!val) return false;
  if (field.type === "num") {
    const n = Number(val.replace(/,/g, ""));
    if (!Number.isFinite(n)) return false;
    const expected = Number(field.expected);
    const tol = field.tol != null ? field.tol : 1e-6;
    return Math.abs(n - expected) <= tol;
  }
  const norm = val.toLowerCase().replace(/\s+/g, " ");
  if (field.type === "select") {
    return norm === String(field.expected ?? "").toLowerCase();
  }
  if (Array.isArray(field.accepted) && field.accepted.length > 0) {
    return field.accepted.some(
      (a) => norm === String(a).toLowerCase().replace(/\s+/g, " ")
    );
  }
  if (field.expected !== undefined) {
    return norm === String(field.expected).toLowerCase().replace(/\s+/g, " ");
  }
  return false;
}

export function getIboTable(exam: ExamDetail): Record<number, number> {
  const raw = exam.iboPointsByCorrect;
  if (!raw) return { 4: 10, 3: 6, 2: 2, 1: 0, 0: 0 };
  const out: Record<number, number> = {};
  for (const [k, v] of Object.entries(raw)) {
    out[Number(k)] = Number(v);
  }
  return out;
}

export function isDecimalScaleExam(exam: ExamDetail): boolean {
  if (exam.mode !== "mtf" || !exam.iboPointsByCorrect) return false;
  return Object.values(exam.iboPointsByCorrect).some(
    (v) => !Number.isInteger(Number(v))
  );
}

export function formatPts(val: number, isDecimal: boolean): string {
  const n = Math.round(Number(val) * 10) / 10;
  return isDecimal ? n.toFixed(1) : String(n);
}

export function getQuestionMaxPts(exam: ExamDetail, q: Part1Question): number {
  if (exam.mode === "mtf") {
    const table = getIboTable(exam);
    const count = q.stmts?.length ?? 4;
    return table[count] ?? table[4] ?? 10;
  }
  return q.pts ?? exam.pointsEach ?? 10;
}

export function getChoiceLabels(exam: ExamDetail, q: Part1Question): (string | number)[] {
  if (q.labels && q.labels.length > 0) return q.labels;
  if (exam.choiceLabels && exam.choiceLabels.length > 0) return exam.choiceLabels;
  return (q.choices || []).map((_, i) => i + 1);
}

export type QuestionGradeStatus = "correct" | "partial" | "wrong" | "unanswered";
export type ReviewFilter =
  | "all"
  | "wrong"
  | "partial"
  | "unanswered"
  | "flagged";

export interface Part1QuestionStatus {
  status: QuestionGradeStatus;
  earned: number;
  max: number;
  correctCount: number;
  totalSub: number;
  answeredCount: number;
}

export interface Part2ProblemStatus {
  status: QuestionGradeStatus;
  earned: number;
  max: number;
  answeredCount: number;
  totalFields: number;
}

export function getPart1Status(
  exam: ExamDetail,
  q: Part1Question,
  answers: AnswerMap
): Part1QuestionStatus {
  if (exam.mode === "mtf") {
    const table = getIboTable(exam);
    const stmts = q.stmts || [];
    const max = table[stmts.length] ?? table[4] ?? 10;
    let correctCount = 0;
    let answeredCount = 0;
    for (const s of stmts) {
      const chosen = answers[`${q.num}_${s.label}`];
      if (chosen) answeredCount++;
      if (chosen === s.key) correctCount++;
    }
    const earned = table[correctCount] ?? 0;
    let status: QuestionGradeStatus;
    if (stmts.length > 0 && correctCount === stmts.length) {
      status = "correct";
    } else if (earned > 0) {
      status = "partial";
    } else if (answeredCount === 0) {
      status = "unanswered";
    } else {
      status = "wrong";
    }
    return {
      status,
      earned,
      max,
      correctCount,
      totalSub: stmts.length,
      answeredCount,
    };
  }

  const max = getQuestionMaxPts(exam, q);
  const picked = getMcqAnswer(answers, q.num);
  const answered = picked !== undefined && String(picked) !== "";
  const isOk = answered && String(picked) === String(q.answer);
  return {
    status: isOk ? "correct" : answered ? "wrong" : "unanswered",
    earned: isOk ? max : 0,
    max,
    correctCount: isOk ? 1 : 0,
    totalSub: 1,
    answeredCount: answered ? 1 : 0,
  };
}

export function getPart2Status(
  p: Part2Problem,
  answers: AnswerMap
): Part2ProblemStatus {
  let earned = 0;
  let answeredCount = 0;
  for (const f of p.fields) {
    const val = answers[f.id];
    if (String(val ?? "").trim()) answeredCount++;
    if (checkPart2Field(f, val)) earned += f.pts;
  }
  let status: QuestionGradeStatus;
  if (p.totalPts > 0 && earned === p.totalPts) {
    status = "correct";
  } else if (earned > 0) {
    status = "partial";
  } else if (answeredCount === 0) {
    status = "unanswered";
  } else {
    status = "wrong";
  }
  return {
    status,
    earned,
    max: p.totalPts,
    answeredCount,
    totalFields: p.fields.length,
  };
}

/** Compact string of only the answers that belong to one Part 1 question (for memo comparisons). */
export function getPart1AnswerSig(
  exam: ExamDetail,
  q: Part1Question,
  answers: AnswerMap
): string {
  if (exam.mode === "mtf") {
    return (q.stmts || [])
      .map((s) => String(answers[`${q.num}_${s.label}`] ?? ""))
      .join("|");
  }
  return String(getMcqAnswer(answers, q.num) ?? "");
}

/** Compact string of only the answers that belong to one Part 2 problem (for memo comparisons). */
export function getPart2AnswerSig(p: Part2Problem, answers: AnswerMap): string {
  return p.fields.map((f) => String(answers[f.id] ?? "")).join("\u0001");
}

export function clearMissedAnswers(
  exam: ExamDetail,
  answers: AnswerMap
): AnswerMap {
  const next: AnswerMap = { ...answers };
  if (exam.mode === "mtf") {
    for (const q of exam.questions) {
      for (const s of q.stmts || []) {
        const key = `${q.num}_${s.label}`;
        if (next[key] !== s.key) {
          delete next[key];
        }
      }
    }
    return next;
  }

  for (const q of exam.questions) {
    const picked = getMcqAnswer(next, q.num);
    if (String(picked) !== String(q.answer)) {
      delete next[String(q.num)];
      delete next[`q${q.num}`];
    }
  }

  if (exam.mode === "mixed") {
    for (const p of exam.part2) {
      for (const f of p.fields) {
        if (!checkPart2Field(f, next[f.id])) {
          delete next[f.id];
        }
      }
    }
  }

  return next;
}

export interface GradeSummary {
  earnedTotal: number;
  maxTotal: number;
  correctStmtsTotal: number;
  totalStmts: number;
  fullQCount: number;
  doneItems: number;
  totalItems: number;
  correctQCount: number;
  partialQCount: number;
  wrongQCount: number;
  unansweredQCount: number;
  part1Earned: number;
  part1Max: number;
  part2Earned: number;
  part2Max: number;
}

export function evaluateExam(exam: ExamDetail, answers: AnswerMap): GradeSummary {
  let earnedTotal = 0;
  let maxTotal = 0;
  let correctStmtsTotal = 0;
  let totalStmts = 0;
  let fullQCount = 0;
  let doneItems = 0;
  let totalItems = 0;
  let correctQCount = 0;
  let partialQCount = 0;
  let wrongQCount = 0;
  let unansweredQCount = 0;
  let part1Earned = 0;
  let part1Max = 0;
  let part2Earned = 0;
  let part2Max = 0;

  if (exam.mode === "mtf") {
    for (const q of exam.questions) {
      const res = getPart1Status(exam, q, answers);
      part1Earned += res.earned;
      part1Max += res.max;
      earnedTotal += res.earned;
      maxTotal += res.max;
      totalStmts += res.totalSub;
      totalItems += res.totalSub;
      doneItems += res.answeredCount;
      correctStmtsTotal += res.correctCount;
      if (res.status === "correct") {
        fullQCount++;
        correctQCount++;
      } else if (res.status === "partial") {
        partialQCount++;
      } else if (res.status === "unanswered") {
        unansweredQCount++;
      } else {
        wrongQCount++;
      }
    }
  } else {
    for (const q of exam.questions) {
      const res = getPart1Status(exam, q, answers);
      totalItems++;
      part1Earned += res.earned;
      part1Max += res.max;
      earnedTotal += res.earned;
      maxTotal += res.max;
      doneItems += res.answeredCount;
      if (res.status === "correct") {
        fullQCount++;
        correctQCount++;
      } else if (res.status === "unanswered") {
        unansweredQCount++;
      } else {
        wrongQCount++;
      }
    }

    if (exam.mode === "mixed") {
      for (const p of exam.part2) {
        const res = getPart2Status(p, answers);
        totalItems += res.totalFields;
        doneItems += res.answeredCount;
        part2Earned += res.earned;
        part2Max += res.max;
        earnedTotal += res.earned;
        maxTotal += res.max;
        if (res.status === "correct") {
          correctQCount++;
        } else if (res.status === "partial") {
          partialQCount++;
        } else if (res.status === "unanswered") {
          unansweredQCount++;
        } else {
          wrongQCount++;
        }
      }
    }
  }

  return {
    earnedTotal,
    maxTotal: exam.totalPoints || maxTotal,
    correctStmtsTotal,
    totalStmts,
    fullQCount,
    doneItems,
    totalItems,
    correctQCount,
    partialQCount,
    wrongQCount,
    unansweredQCount,
    part1Earned,
    part1Max,
    part2Earned,
    part2Max,
  };
}
