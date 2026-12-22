import { getChoiceLabels } from "./grading";
import { findLatexErrors } from "./render-katex";
import type { ExamDetail } from "./types";

const MAX_WARNINGS = 50;

/**
 * Problems that are worth fixing but don't stop an upload: questions nobody can get right,
 * missing diagrams, and LaTeX that will show as red source text.
 */
export function getExamWarnings(exam: ExamDetail): string[] {
  const out: string[] = [];

  const latex = (where: string, ...parts: (string | null | undefined)[]) => {
    for (const bad of parts.flatMap(findLatexErrors)) out.push(`${where}: invalid LaTeX ${bad}`);
  };
  const diagram = (where: string, key: string | undefined) => {
    if (key && !exam.diagrams[key]) out.push(`${where}: diagram "${key}" is not in diagrams`);
  };

  latex("instructions", exam.instructionsHtml);
  for (const [key, html] of Object.entries(exam.diagrams)) latex(`diagram "${key}"`, html);

  const seenNums = new Set<number>();
  for (const q of exam.questions) {
    const where = `question ${q.num}`;
    if (seenNums.has(q.num)) out.push(`${where}: number used twice, so both share one answer`);
    seenNums.add(q.num);
    diagram(where, q.svg ? undefined : q.diagram);
    latex(
      where,
      q.stem,
      q.promptEnd,
      q.solutionHtml,
      q.svg,
      ...(q.statements ?? []),
      ...(q.choices ?? []),
      ...(q.stmts ?? []).flatMap((s) => [s.html, s.expHtml])
    );

    if (exam.mode === "mtf") {
      const count = q.stmts?.length ?? 0;
      if (count === 0) out.push(`${where}: no statements (stmts)`);
      else if (count === 1 && !exam.iboPointsByCorrect) {
        out.push(`${where}: 1 statement earns 0 points with the default scoring table`);
      }
      continue;
    }
    const choiceCount = q.choices?.length ?? 0;
    const labels = getChoiceLabels(exam, q).slice(0, choiceCount).map(String);
    if (choiceCount === 0) out.push(`${where}: no choices`);
    else if (labels.length < choiceCount) {
      out.push(`${where}: ${choiceCount} choices but only ${labels.length} labels`);
    }
    if (q.answer === undefined) out.push(`${where}: no answer`);
    else if (choiceCount > 0 && !labels.includes(String(q.answer))) {
      out.push(`${where}: answer "${q.answer}" is not one of ${labels.join(", ")}`);
    }
  }

  const seenFields = new Set<string>();
  for (const p of exam.part2) {
    const where = `part 2 "${p.title}"`;
    diagram(where, p.svg ? undefined : p.diagram);
    latex(where, p.stem, p.solutionHtml, p.svg);
    for (const f of p.fields) {
      const field = `${where}, field "${f.id}"`;
      if (seenFields.has(f.id)) out.push(`${field}: id used twice, so both share one answer`);
      seenFields.add(f.id);
      latex(field, f.label, f.display, f.displayAnswer, ...(f.options ?? []));
      if (f.expected === undefined && !f.accepted?.length) out.push(`${field}: no expected answer`);
      else if (f.type === "num" && !Number.isFinite(Number(f.expected))) {
        out.push(`${field}: expected "${f.expected}" is not a number`);
      } else if (f.type === "select" && !f.options?.includes(String(f.expected))) {
        out.push(`${field}: expected "${f.expected}" is not one of its options`);
      }
    }
  }

  return out.length > MAX_WARNINGS
    ? [...out.slice(0, MAX_WARNINGS), `and ${out.length - MAX_WARNINGS} more`]
    : out;
}
