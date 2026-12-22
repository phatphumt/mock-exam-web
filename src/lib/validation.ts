import { z } from "zod";

export const mtfStatementSchema = z.object({
  label: z.string().min(1),
  html: z.string(),
  key: z.enum(["T", "F"]),
  expHtml: z.string().optional(),
});

export const part2FieldSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  type: z.enum(["num", "text", "textset", "select", "ordinal"]).default("text"),
  expected: z.union([z.string(), z.number()]).optional(),
  tol: z.number().optional(),
  pts: z.number().nonnegative(),
  display: z.string().optional(),
  displayAnswer: z.string().optional(),
  unit: z.string().optional(),
  placeholder: z.string().optional(),
  options: z.array(z.string()).optional(),
  accepted: z.array(z.string()).optional(),
});

export const part1QuestionInputSchema = z.object({
  id: z.string().min(1).optional(),
  section: z.literal("part1").optional(),
  num: z.number().int().positive().optional(),
  pts: z.number().nonnegative().optional(),
  points: z.number().nonnegative().optional(),
  stem: z.string().default(""),
  statements: z.array(z.string()).optional(),
  promptEnd: z.string().optional(),
  leadIn: z.string().optional(),
  diagram: z.string().optional(),
  svg: z.string().optional(),
  choices: z.array(z.string()).optional(),
  labels: z.array(z.union([z.string(), z.number()])).optional(),
  answer: z.union([z.string(), z.number()]).optional(),
  stmts: z.array(mtfStatementSchema).optional(),
  solutionHtml: z.string().optional(),
  solution: z.string().optional(),
});

export const part2ProblemInputSchema = z.object({
  id: z.string().min(1).optional(),
  dbId: z.string().min(1).optional(),
  section: z.literal("part2").optional(),
  num: z.number().int().positive().optional(),
  part2Id: z.string().min(1).optional(),
  title: z.string().min(1),
  totalPts: z.number().nonnegative().optional(),
  points: z.number().nonnegative().optional(),
  stem: z.string().default(""),
  diagram: z.string().optional(),
  svg: z.string().optional(),
  fields: z.array(part2FieldSchema).default([]),
  solutionHtml: z.string().optional(),
  solution: z.string().optional(),
});

export const unifiedQuestionInputSchema = z.union([
  part2ProblemInputSchema.extend({ section: z.literal("part2") }),
  part1QuestionInputSchema.extend({ section: z.literal("part1").optional() }),
]);

const expiresAtSchema = z
  .string()
  .refine((v) => !v.trim() || !Number.isNaN(Date.parse(v)), {
    message: 'expiresAt must be a date such as "2026-12-31"',
  });

export const createExamSchema = z.object({
  slug: z
    .string()
    .min(1)
    .max(120)
    .regex(/^[a-z0-9-]+$/, "slug must be lowercase alphanumeric with hyphens"),
  title: z.string().min(1),
  subtitle: z.string().optional().default(""),
  subject: z.string().min(1),
  level: z.string().optional().default(""),
  formatSummary: z.string().optional().default(""),
  summary: z.string().optional().default(""),
  lang: z.enum(["th", "en"]).optional().default("th"),
  mode: z.enum(["mcq", "mtf", "mixed"]).default("mcq"),
  totalPoints: z.number().nonnegative().optional().default(100),
  pointsEach: z.number().nonnegative().nullable().optional(),
  questionPrefix: z.string().nullable().optional(),
  defaultLeadIn: z.string().nullable().optional(),
  instructionsHtml: z.string().optional().default(""),
  part1Title: z.string().nullable().optional(),
  part1Meta: z.string().nullable().optional(),
  part2Title: z.string().nullable().optional(),
  part2Meta: z.string().nullable().optional(),
  choiceLabels: z.array(z.union([z.string(), z.number()])).nullable().optional(),
  iboPointsByCorrect: z.record(z.string(), z.number()).nullable().optional(),
  diagrams: z.record(z.string(), z.string()).optional().default({}),
  tags: z.array(z.string()).optional().default([]),
  storageKey: z.string().optional(),
  // Left out, an existing exam keeps the PDFs it has
  examPdfUrl: z.string().optional(),
  solutionsPdfUrl: z.string().optional(),
  date: z.string().optional(),
  expiresAt: expiresAtSchema.nullable().optional(),
  archivedAt: z.string().nullable().optional(),
  questions: z.array(part1QuestionInputSchema).optional(),
  part2: z.array(part2ProblemInputSchema).optional(),
});

export const updateExamSchema = createExamSchema.partial().omit({ slug: true });

export const addQuestionsBodySchema = z.union([
  z.object({
    questions: z.array(unifiedQuestionInputSchema).min(1),
  }),
  z.array(unifiedQuestionInputSchema).min(1),
  unifiedQuestionInputSchema,
]);

export const updateQuestionSchema = z.object({
  section: z.enum(["part1", "part2"]).optional(),
  num: z.number().int().positive().optional(),
  part2Id: z.string().min(1).optional(),
  title: z.string().optional(),
  pts: z.number().nonnegative().optional(),
  points: z.number().nonnegative().optional(),
  totalPts: z.number().nonnegative().optional(),
  stem: z.string().optional(),
  statements: z.array(z.string()).optional(),
  promptEnd: z.string().nullable().optional(),
  leadIn: z.string().nullable().optional(),
  diagram: z.string().nullable().optional(),
  svg: z.string().nullable().optional(),
  choices: z.array(z.string()).optional(),
  labels: z.array(z.union([z.string(), z.number()])).optional(),
  answer: z.union([z.string(), z.number()]).optional(),
  stmts: z.array(mtfStatementSchema).optional(),
  fields: z.array(part2FieldSchema).optional(),
  solutionHtml: z.string().optional(),
  solution: z.string().optional(),
});
