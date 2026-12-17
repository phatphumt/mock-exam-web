import katex from "katex";
import type { ExamDetail } from "./types";

const MATH_REGEX =
  /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?!\s)([^$\n]+?)(?<!\s)\$)/g;

function braceScripts(expr: string): string {
  return expr
    .replace(/\^(-?[A-Za-z0-9]+)/g, "^{$1}")
    .replace(/_([A-Za-z0-9]+)/g, "_{$1}")
    .replace(/^det\(/, "\\det(")
    .replace(/^tr\(/, "\\operatorname{tr}(");
}

function normalizeBareMath(input: string): string {
  // Convert bare math expressions like (A^-1)_11, (M(5)^-1)_22, tr(B^-1), det(2AB^T), X_11, k_inf
  let out = input.replace(
    /(^|[\s:])((?:(?:det|tr)\([^)]*[\^_][^)]*\))|(?:\([A-Za-z0-9()+\-*/^_]+\)(?:[\^_]\{?-?[A-Za-z0-9,]+\}?)+)|(?:[A-Za-z](?:[\^_]\{?-?[A-Za-z0-9,]+\}?)+))(?=[\s)=,;:.]|$)/g,
    (_, pre: string, expr: string) => `${pre}$${braceScripts(expr)}$`
  );
  // Also format standalone det(A), det(B), det(2A), det(AB), det(C)
  out = out.replace(
    /(^|[\s:])(det\([A-Za-z0-9]+\))(?=[\s=]|$)/g,
    (_, pre: string, expr: string) => `${pre}$${braceScripts(expr)}$`
  );
  return out;
}

export function renderMathInHtml(input: string): string {
  if (!input) return "";
  // Skip KaTeX pass if already pre-rendered by KaTeX
  if (input.includes("katex-html")) {
    return input;
  }

  // Split around HTML tags so we don't touch attributes or <svg> blocks
  const parts = input.split(/(<svg[\s\S]*?<\/svg>|<[^>]+>)/gi);
  return parts
    .map((part) => {
      if (!part || part.startsWith("<")) return part;
      const withMath =
        !part.includes("$") && !part.includes("\\(") && !part.includes("\\[")
          ? normalizeBareMath(part)
          : part;
      if (
        !withMath.includes("$") &&
        !withMath.includes("\\(") &&
        !withMath.includes("\\[")
      ) {
        return withMath;
      }
      return withMath.replace(MATH_REGEX, (match) => {
        let tex = "";
        let displayMode = false;
        if (match.startsWith("$$") && match.endsWith("$$")) {
          tex = match.slice(2, -2);
          displayMode = true;
        } else if (match.startsWith("\\[") && match.endsWith("\\]")) {
          tex = match.slice(2, -2);
          displayMode = true;
        } else if (match.startsWith("\\(") && match.endsWith("\\)")) {
          tex = match.slice(2, -2);
          displayMode = false;
        } else if (match.startsWith("$") && match.endsWith("$")) {
          tex = match.slice(1, -1);
          displayMode = false;
        }
        try {
          return katex.renderToString(tex, {
            displayMode,
            throwOnError: false,
            strict: false,
          });
        } catch {
          return match;
        }
      });
    })
    .join("");
}

/** Pre-render all KaTeX expressions on the server so the client ships zero KaTeX JS. */
export function prerenderExamMath(exam: ExamDetail): ExamDetail {
  return {
    ...exam,
    instructionsHtml: exam.instructionsHtml
      ? renderMathInHtml(exam.instructionsHtml)
      : exam.instructionsHtml,
    questions: exam.questions.map((q) => ({
      ...q,
      stem: renderMathInHtml(q.stem),
      promptEnd: q.promptEnd ? renderMathInHtml(q.promptEnd) : q.promptEnd,
      solutionHtml: q.solutionHtml
        ? renderMathInHtml(q.solutionHtml)
        : q.solutionHtml,
      statements: q.statements?.map((st) => renderMathInHtml(st)),
      choices: q.choices?.map((c) => renderMathInHtml(c)),
      stmts: q.stmts?.map((s) => ({
        ...s,
        html: renderMathInHtml(s.html),
        expHtml: s.expHtml ? renderMathInHtml(s.expHtml) : s.expHtml,
      })),
    })),
    part2: exam.part2.map((p) => ({
      ...p,
      stem: renderMathInHtml(p.stem),
      solutionHtml: p.solutionHtml
        ? renderMathInHtml(p.solutionHtml)
        : p.solutionHtml,
      fields: p.fields.map((f) => ({
        ...f,
        label: renderMathInHtml(f.label),
        displayAnswer: f.displayAnswer
          ? renderMathInHtml(f.displayAnswer)
          : f.displayAnswer,
        display: f.display ? renderMathInHtml(f.display) : f.display,
      })),
    })),
  };
}
