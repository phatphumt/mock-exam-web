import type { ExamDetail, Part1Question, Part2Field } from "./types";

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

export interface GradeSummary {
  earnedTotal: number;
  maxTotal: number;
  correctStmtsTotal: number;
  totalStmts: number;
  fullQCount: number;
  doneItems: number;
  totalItems: number;
}

export function evaluateExam(exam: ExamDetail, answers: AnswerMap): GradeSummary {
  let earnedTotal = 0;
  let maxTotal = 0;
  let correctStmtsTotal = 0;
  let totalStmts = 0;
  let fullQCount = 0;
  let doneItems = 0;
  let totalItems = 0;

  if (exam.mode === "mtf") {
    const table = getIboTable(exam);
    for (const q of exam.questions) {
      const stmts = q.stmts || [];
      const qMax = table[stmts.length] ?? table[4] ?? 10;
      maxTotal += qMax;
      let qCorrect = 0;
      for (const s of stmts) {
        totalStmts++;
        totalItems++;
        const chosen = answers[`${q.num}_${s.label}`];
        if (chosen) doneItems++;
        if (chosen === s.key) {
          qCorrect++;
          correctStmtsTotal++;
        }
      }
      earnedTotal += table[qCorrect] ?? 0;
      if (qCorrect === stmts.length && stmts.length > 0) fullQCount++;
    }
  } else {
    for (const q of exam.questions) {
      totalItems++;
      const qPts = getQuestionMaxPts(exam, q);
      maxTotal += qPts;
      const picked = getMcqAnswer(answers, q.num);
      if (picked !== undefined && String(picked) !== "") doneItems++;
      if (String(picked) === String(q.answer)) {
        earnedTotal += qPts;
        fullQCount++;
      }
    }

    if (exam.mode === "mixed") {
      for (const p of exam.part2) {
        maxTotal += p.totalPts;
        let pEarned = 0;
        for (const f of p.fields) {
          totalItems++;
          const val = answers[f.id];
          if (String(val ?? "").trim()) doneItems++;
          if (checkPart2Field(f, val)) {
            pEarned += f.pts;
          }
        }
        earnedTotal += pEarned;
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
  };
}
