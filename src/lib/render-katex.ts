import katex from "katex";
// Adds \ce{...} for chemistry
import "katex/contrib/mhchem";
import type { ExamDetail } from "./types";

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

/**
 * One left-to-right scan. Math is matched before tags, so "$a<b$" is math rather than a
 * broken <b> tag. SVG blocks and real tags pass through untouched; "\$" is a plain dollar.
 */
const TOKEN_REGEX =
  /(<svg[\s\S]*?<\/svg>)|(<!--[\s\S]*?-->|<\/?[a-zA-Z][^>]*>)|(\\\$)|(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?!\s)(?:\\.|[^$\\\n])+?(?<![\s\\])\$)/g;

const HTML_TAG_IN_MATH = /<\/?(?:b|i|u|p|em|strong|span|div|br|sub|sup|td|tr|th|li)(?:\s[^>]*)?\/?>/i;

const ENTITIES: Record<string, string> = {
  "&lt;": "<",
  "&gt;": ">",
  "&amp;": "&",
  "&nbsp;": " ",
  "&quot;": '"',
  "&#39;": "'",
};

function parseMath(token: string): { tex: string; displayMode: boolean } {
  const displayMode = token.startsWith("$$") || token.startsWith("\\[");
  const cut = token.startsWith("$") && !displayMode ? 1 : 2;
  const tex = token
    .slice(cut, -cut)
    .replace(/&(?:lt|gt|amp|nbsp|quot|#39);/g, (e) => ENTITIES[e]);
  return { tex, displayMode };
}

/** "$5 and $10" is money: it opens with a digit and the closing $ starts another number. */
function isMoney(token: string, next: string): boolean {
  return /^\$\d/.test(token) && !token.startsWith("$$") && /^\d/.test(next);
}

type Piece = { kind: "raw" | "tag" | "text" | "math"; value: string };

function tokenize(input: string): Piece[] {
  const pieces: Piece[] = [];
  const re = new RegExp(TOKEN_REGEX);
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(input))) {
    const [token, svg, tag, dollar, math] = match;
    if (
      math &&
      (isMoney(token, input.slice(re.lastIndex)) || HTML_TAG_IN_MATH.test(token))
    ) {
      // Not math after all: step past the opening delimiter and keep looking
      re.lastIndex = match.index + (token.startsWith("$") && !token.startsWith("$$") ? 1 : 2);
      continue;
    }
    if (match.index > last) {
      pieces.push({ kind: "text", value: input.slice(last, match.index) });
    }
    if (svg) pieces.push({ kind: "raw", value: token });
    else if (tag) pieces.push({ kind: "tag", value: token });
    else if (dollar) pieces.push({ kind: "raw", value: "$" });
    else pieces.push({ kind: "math", value: token });
    last = re.lastIndex;
  }
  if (last < input.length) pieces.push({ kind: "text", value: input.slice(last) });
  return pieces;
}

function renderToken(token: string): string {
  const { tex, displayMode } = parseMath(token);
  try {
    return katex.renderToString(tex, { displayMode, throwOnError: false, strict: false });
  } catch {
    return token;
  }
}

export function renderMathInHtml(input: string, { bareMath = true } = {}): string {
  if (!input) return "";
  // Skip KaTeX pass if already pre-rendered by KaTeX
  if (input.includes("katex-html")) {
    return input;
  }

  const pieces = tokenize(input);
  return pieces
    .map((piece, i) => {
      if (piece.kind === "math") return renderToken(piece.value);
      if (piece.kind !== "text" || !bareMath) return piece.value;
      // Bare math such as X_11 is only converted where the author wrote no LaTeX beside it
      const besideMath = [pieces[i - 1], pieces[i + 1]].some((p) => p?.kind === "math");
      if (besideMath || piece.value.includes("$")) return piece.value;
      const withMath = normalizeBareMath(piece.value);
      if (withMath === piece.value) return withMath;
      return tokenize(withMath)
        .map((p) => (p.kind === "math" ? renderToken(p.value) : p.value))
        .join("");
    })
    .join("");
}

/** The LaTeX in this HTML that KaTeX cannot draw, for reporting back to whoever uploaded it. */
export function findLatexErrors(input: string | null | undefined): string[] {
  if (!input || input.includes("katex-html")) return [];
  return tokenize(input).flatMap((piece) => {
    if (piece.kind !== "math") return [];
    const { tex, displayMode } = parseMath(piece.value);
    try {
      katex.renderToString(tex, { displayMode, throwOnError: true, strict: false });
      return [];
    } catch {
      return [piece.value.slice(0, 80)];
    }
  });
}

/** Lets a wide table scroll by itself instead of stretching the page. */
function renderRichHtml(input: string): string {
  return renderMathInHtml(input).replace(
    /<table[\s\S]*?<\/table>/gi,
    (table) => `<div class="table-scroll">${table}</div>`
  );
}

/**
 * Prepares a diagram: LaTeX in data tables, a viewBox so fixed-size SVGs can shrink to fit,
 * and ids made unique, since every diagram shares one page and arrowheads are found by id.
 */
function prepareDiagram(input: string, scope: string): string {
  const html = renderMathInHtml(input, { bareMath: false });
  if (!html.includes("<svg")) return html;

  const sized = html.replace(/<svg\b[^>]*>/gi, (tag) => {
    if (/\bviewBox\s*=/i.test(tag)) return tag;
    const size = (name: string) =>
      tag.match(new RegExp(`\\s${name}\\s*=\\s*["']?([\\d.]+)(?:px)?["'\\s>]`, "i"))?.[1];
    const width = size("width");
    const height = size("height");
    return width && height
      ? tag.replace(/^<svg/i, `<svg viewBox="0 0 ${width} ${height}"`)
      : tag;
  });

  const ids = new Set(Array.from(sized.matchAll(/\sid\s*=\s*["']([^"']+)["']/g), (m) => m[1]));
  if (ids.size === 0) return sized;
  const rename = (id: string) => (ids.has(id) ? `${scope}-${id}` : id);
  return sized
    .replace(/(\sid\s*=\s*["'])([^"']+)/g, (_, pre: string, id: string) => pre + rename(id))
    .replace(/(url\(\s*["']?#)([^"')\s]+)/g, (_, pre: string, id: string) => pre + rename(id))
    .replace(/(href\s*=\s*["']#)([^"']+)/g, (_, pre: string, id: string) => pre + rename(id))
    .replace(
      /(\saria-(?:labelledby|describedby)\s*=\s*["'])([^"']+)/g,
      (_, pre: string, list: string) => pre + list.split(/\s+/).map(rename).join(" ")
    )
    .replace(/<style[\s\S]*?<\/style>/gi, (css) =>
      css.replace(/#([\w-]+)(?=[^{}]*\{)/g, (_, id: string) => `#${rename(id)}`)
    );
}

/** Pre-render all KaTeX expressions on the server so the client ships zero KaTeX JS. */
export function prerenderExamMath(exam: ExamDetail): ExamDetail {
  return {
    ...exam,
    instructionsHtml: exam.instructionsHtml
      ? renderRichHtml(exam.instructionsHtml)
      : exam.instructionsHtml,
    diagrams: Object.fromEntries(
      Object.entries(exam.diagrams).map(([key, html], i) => [key, prepareDiagram(html, `d${i}`)])
    ),
    questions: exam.questions.map((q, i) => ({
      ...q,
      svg: q.svg ? prepareDiagram(q.svg, `q${i}`) : q.svg,
      stem: renderRichHtml(q.stem),
      promptEnd: q.promptEnd ? renderRichHtml(q.promptEnd) : q.promptEnd,
      solutionHtml: q.solutionHtml
        ? renderRichHtml(q.solutionHtml)
        : q.solutionHtml,
      statements: q.statements?.map((st) => renderRichHtml(st)),
      choices: q.choices?.map((c) => renderMathInHtml(c)),
      stmts: q.stmts?.map((s) => ({
        ...s,
        html: renderRichHtml(s.html),
        expHtml: s.expHtml ? renderRichHtml(s.expHtml) : s.expHtml,
      })),
    })),
    part2: exam.part2.map((p, i) => ({
      ...p,
      svg: p.svg ? prepareDiagram(p.svg, `p${i}`) : p.svg,
      stem: renderRichHtml(p.stem),
      solutionHtml: p.solutionHtml
        ? renderRichHtml(p.solutionHtml)
        : p.solutionHtml,
      fields: p.fields.map((f) => ({
        ...f,
        optionsHtml: f.options?.some((o) => o.includes("$") || o.includes("\\("))
          ? f.options.map((o) => renderMathInHtml(o))
          : undefined,
        label: renderMathInHtml(f.label),
        displayAnswer: f.displayAnswer
          ? renderMathInHtml(f.displayAnswer)
          : f.displayAnswer,
        display: f.display ? renderMathInHtml(f.display) : f.display,
      })),
    })),
  };
}
