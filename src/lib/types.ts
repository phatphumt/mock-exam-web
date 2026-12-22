export type ExamMode = "mcq" | "mtf" | "mixed";
export type ExamLang = "th" | "en";
export type QuestionSection = "part1" | "part2";

export interface MtfStatement {
  label: string;
  html: string;
  key: "T" | "F";
  expHtml?: string;
}

export interface Part2Field {
  id: string;
  label: string;
  type: "num" | "text" | "textset" | "select" | "ordinal";
  expected?: string | number;
  tol?: number;
  pts: number;
  display?: string;
  displayAnswer?: string;
  unit?: string;
  placeholder?: string;
  options?: string[];
  /** Set on the server when the options contain LaTeX */
  optionsHtml?: string[];
  accepted?: string[];
}

export interface Part1Question {
  id: string;
  num: number;
  pts?: number;
  stem: string;
  statements?: string[];
  promptEnd?: string;
  leadIn?: string;
  diagram?: string;
  svg?: string;
  // MCQ fields
  choices?: string[];
  labels?: (string | number)[];
  answer?: string | number;
  // MTF fields
  stmts?: MtfStatement[];
  // Solution
  solutionHtml?: string;
}

export interface Part2Problem {
  id: string;
  dbId?: string;
  num: number;
  title: string;
  totalPts: number;
  stem: string;
  diagram?: string;
  svg?: string;
  fields: Part2Field[];
  solutionHtml?: string;
}

export interface ExamSummary {
  slug: string;
  title: string;
  subtitle: string;
  subject: string;
  level: string;
  formatSummary: string;
  summary: string;
  lang: ExamLang;
  mode: ExamMode;
  totalPoints: number;
  questionCount: number;
  /** Answers a finished exam has: one per statement or field, not one per question */
  itemCount: number;
  part1Count: number;
  part2Count: number;
  storageKey: string;
  date: string;
  expiresAt?: string | null;
  archivedAt?: string | null;
  isArchived: boolean;
  tags: string[];
  examPdfUrl: string;
  solutionsPdfUrl: string;
}

export interface ExamDetail extends ExamSummary {
  pointsEach?: number | null;
  questionPrefix?: string | null;
  defaultLeadIn?: string | null;
  instructionsHtml: string;
  part1Title?: string | null;
  part1Meta?: string | null;
  part2Title?: string | null;
  part2Meta?: string | null;
  choiceLabels?: (string | number)[] | null;
  iboPointsByCorrect?: Record<string, number> | null;
  diagrams: Record<string, string>;
  questions: Part1Question[];
  part2: Part2Problem[];
}
