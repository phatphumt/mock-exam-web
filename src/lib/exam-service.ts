import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { ensureDb, getDb, isSchemaMismatchError } from "./db";
import { exams, questions, type ExamRow, type QuestionRow } from "./db/schema";
import { permanentlyDeletePdfUrl } from "./pdf-cleanup";
import { revalidateExamCaches } from "./revalidate";
import type {
  ExamDetail,
  ExamLang,
  ExamMode,
  ExamSummary,
  Part1Question,
  Part2Problem,
} from "./types";
import type { z } from "zod";
import type {
  createExamSchema,
  part1QuestionInputSchema,
  part2ProblemInputSchema,
  unifiedQuestionInputSchema,
  updateExamSchema,
  updateQuestionSchema,
} from "./validation";

function safeParseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function rowToPart1(row: QuestionRow): Part1Question {
  const payload = safeParseJson<Record<string, unknown>>(row.payloadJson, {});
  return {
    id: row.id,
    num: row.num,
    pts: row.points ?? undefined,
    stem: row.stem,
    statements: Array.isArray(payload.statements) ? (payload.statements as string[]) : undefined,
    promptEnd: row.promptEnd ?? undefined,
    leadIn: row.leadIn ?? undefined,
    diagram: row.diagramKey ?? undefined,
    svg: row.svg ?? undefined,
    choices: Array.isArray(payload.choices) ? (payload.choices as string[]) : undefined,
    labels: Array.isArray(payload.labels) ? (payload.labels as (string | number)[]) : undefined,
    answer:
      payload.answer !== undefined
        ? (payload.answer as string | number)
        : undefined,
    stmts: Array.isArray(payload.stmts) ? (payload.stmts as Part1Question["stmts"]) : undefined,
    solutionHtml: row.solutionHtml || undefined,
  };
}

function rowToPart2(row: QuestionRow): Part2Problem {
  const payload = safeParseJson<Record<string, unknown>>(row.payloadJson, {});
  const fields = Array.isArray(payload.fields) ? (payload.fields as Part2Problem["fields"]) : [];
  const computedPts = fields.reduce((acc, f) => acc + (Number(f.pts) || 0), 0);
  return {
    id: row.part2Id || `P${row.num}`,
    dbId: row.id,
    num: row.num,
    title: row.title || `Problem ${row.num}`,
    totalPts: row.points ?? computedPts,
    stem: row.stem,
    diagram: row.diagramKey ?? undefined,
    svg: row.svg ?? undefined,
    fields,
    solutionHtml: row.solutionHtml || undefined,
  };
}

function parseExpiryTime(expiresAt: string | null | undefined): number | null {
  if (!expiresAt?.trim()) return null;
  const raw = expiresAt.trim();
  // Date-only strings like "2026-12-31" expire at end of that day UTC+7 (or ISO end-of-day)
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const t = Date.parse(`${raw}T23:59:59+07:00`);
    return Number.isNaN(t) ? null : t;
  }
  const t = Date.parse(raw);
  return Number.isNaN(t) ? null : t;
}

export function isExamExpired(expiresAt: string | null | undefined): boolean {
  const ts = parseExpiryTime(expiresAt);
  if (ts === null) return false;
  return Date.now() >= ts;
}

function rowToExamSummary(
  row: ExamRow,
  part1Count: number,
  part2Count: number,
  itemCount: number
): ExamSummary {
  const isArchived = Boolean(row.archivedAt) || isExamExpired(row.expiresAt);
  return {
    slug: row.slug,
    title: row.title,
    subtitle: row.subtitle,
    subject: row.subject,
    level: row.level,
    formatSummary: row.formatSummary,
    summary: row.summary,
    lang: (row.lang === "en" ? "en" : "th") as ExamLang,
    mode: (row.mode as ExamMode) || "mcq",
    totalPoints: row.totalPoints,
    questionCount: part1Count + part2Count,
    itemCount,
    part1Count,
    part2Count,
    storageKey: row.storageKey,
    date: row.date,
    expiresAt: row.expiresAt ?? null,
    archivedAt: row.archivedAt ?? null,
    isArchived,
    tags: safeParseJson<string[]>(row.tagsJson, []),
    // Archived exams are live-web only; never expose PDF URLs
    examPdfUrl: isArchived ? "" : row.examPdfUrl,
    solutionsPdfUrl: isArchived ? "" : row.solutionsPdfUrl,
  };
}

export async function archiveExam(slug: string): Promise<ExamDetail | null> {
  const db = await ensureDb();
  const [existing] = await db
    .select()
    .from(exams)
    .where(eq(exams.slug, slug))
    .limit(1);
  if (!existing) return null;

  await Promise.all([
    permanentlyDeletePdfUrl(existing.examPdfUrl),
    permanentlyDeletePdfUrl(existing.solutionsPdfUrl),
  ]);

  const now = new Date().toISOString();
  await db
    .update(exams)
    .set({
      archivedAt: existing.archivedAt || now,
      examPdfUrl: "",
      solutionsPdfUrl: "",
      updatedAt: now,
    })
    .where(eq(exams.slug, slug));

  revalidateExamCaches(slug);
  return getExamBySlug(slug);
}

export async function archiveExpiredExams(): Promise<string[]> {
  const db = await ensureDb();
  const candidates = await db
    .select()
    .from(exams)
    .where(and(isNotNull(exams.expiresAt), isNull(exams.archivedAt)));

  const archivedSlugs: string[] = [];
  for (const row of candidates) {
    if (isExamExpired(row.expiresAt)) {
      await archiveExam(row.slug);
      archivedSlugs.push(row.slug);
    }
  }
  return archivedSlugs;
}

async function runListExamsQuery() {
  const db = getDb();
  return db
    .select({
      exam: exams,
      part1Count: sql<number>`COALESCE(SUM(CASE WHEN ${questions.section} = 'part1' THEN 1 ELSE 0 END), 0)`,
      part2Count: sql<number>`COALESCE(SUM(CASE WHEN ${questions.section} = 'part2' THEN 1 ELSE 0 END), 0)`,
      itemCount: sql<number>`COALESCE(SUM(CASE
        WHEN ${questions.id} IS NULL THEN 0
        WHEN ${questions.section} = 'part2' THEN json_array_length(${questions.payloadJson}, '$.fields')
        WHEN ${exams.mode} = 'mtf' THEN json_array_length(${questions.payloadJson}, '$.stmts')
        ELSE 1 END), 0)`,
    })
    .from(exams)
    .leftJoin(questions, eq(exams.slug, questions.examSlug))
    .groupBy(exams.slug)
    .orderBy(desc(exams.date), desc(exams.updatedAt));
}

export async function listExams(filters?: {
  subject?: string;
  q?: string;
  status?: "active" | "archived" | "all";
}): Promise<ExamSummary[]> {
  let rows;
  try {
    rows = await runListExamsQuery();
  } catch (err) {
    if (!isSchemaMismatchError(err)) throw err;
    await ensureDb();
    rows = await runListExamsQuery();
  }

  // Lazily enforce permanent PDF deletion for any newly expired exam
  const newlyExpired = rows.filter(
    (r) => !r.exam.archivedAt && isExamExpired(r.exam.expiresAt)
  );
  if (newlyExpired.length > 0) {
    for (const r of newlyExpired) {
      await archiveExam(r.exam.slug);
    }
    rows = await runListExamsQuery();
  }

  let summaries = rows.map((row) =>
    rowToExamSummary(
      row.exam,
      Number(row.part1Count) || 0,
      Number(row.part2Count) || 0,
      Number(row.itemCount) || 0
    )
  );

  if (filters?.status === "active") {
    summaries = summaries.filter((e) => !e.isArchived);
  } else if (filters?.status === "archived") {
    summaries = summaries.filter((e) => e.isArchived);
  }

  if (filters?.subject && filters.subject !== "All") {
    const target = filters.subject.toLowerCase();
    summaries = summaries.filter((e) => e.subject.toLowerCase() === target);
  }

  if (filters?.q?.trim()) {
    const needle = filters.q.trim().toLowerCase();
    summaries = summaries.filter((e) => {
      const hay = [
        e.title,
        e.subtitle,
        e.subject,
        e.level,
        e.formatSummary,
        e.slug,
        ...e.tags,
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(needle);
    });
  }

  return summaries;
}

async function runGetExamQuery(slug: string) {
  const db = getDb();
  const [[row], qRows] = await Promise.all([
    db.select().from(exams).where(eq(exams.slug, slug)).limit(1),
    db
      .select()
      .from(questions)
      .where(eq(questions.examSlug, slug))
      .orderBy(asc(questions.section), asc(questions.num)),
  ]);
  return { row, qRows };
}

export async function getExamBySlug(slug: string): Promise<ExamDetail | null> {
  let result;
  try {
    result = await runGetExamQuery(slug);
  } catch (err) {
    if (!isSchemaMismatchError(err)) throw err;
    await ensureDb();
    result = await runGetExamQuery(slug);
  }
  let { row, qRows } = result;
  if (!row) return null;

  // Lazily enforce permanent PDF deletion if newly expired
  if (!row.archivedAt && isExamExpired(row.expiresAt)) {
    await archiveExam(row.slug);
    const refreshed = await runGetExamQuery(slug);
    if (!refreshed.row) return null;
    row = refreshed.row;
    qRows = refreshed.qRows;
  }

  const part1: Part1Question[] = [];
  const part2: Part2Problem[] = [];

  for (const qr of qRows) {
    if (qr.section === "part2") part2.push(rowToPart2(qr));
    else part1.push(rowToPart1(qr));
  }

  const itemCount =
    part2.reduce((n, p) => n + p.fields.length, 0) +
    (row.mode === "mtf"
      ? part1.reduce((n, q) => n + (q.stmts?.length ?? 0), 0)
      : part1.length);
  const summary = rowToExamSummary(row, part1.length, part2.length, itemCount);
  return {
    ...summary,
    pointsEach: row.pointsEach,
    questionPrefix: row.questionPrefix,
    defaultLeadIn: row.defaultLeadIn,
    instructionsHtml: row.instructionsHtml,
    part1Title: row.part1Title,
    part1Meta: row.part1Meta,
    part2Title: row.part2Title,
    part2Meta: row.part2Meta,
    choiceLabels: safeParseJson<(string | number)[] | null>(row.choiceLabelsJson, null),
    iboPointsByCorrect: safeParseJson<Record<string, number> | null>(
      row.iboPointsJson,
      null
    ),
    diagrams: safeParseJson<Record<string, string>>(row.diagramsJson, {}),
    questions: part1,
    part2,
  };
}

function buildPart1Insert(
  slug: string,
  input: z.infer<typeof part1QuestionInputSchema>,
  fallbackNum: number,
  now: string
) {
  const num = input.num ?? fallbackNum;
  const payload: Record<string, unknown> = {};
  if (input.choices !== undefined) payload.choices = input.choices;
  if (input.labels !== undefined) payload.labels = input.labels;
  if (input.statements !== undefined) payload.statements = input.statements;
  if (input.answer !== undefined) payload.answer = input.answer;
  if (input.stmts !== undefined) payload.stmts = input.stmts;

  return {
    id: input.id || randomUUID(),
    examSlug: slug,
    section: "part1" as const,
    num,
    part2Id: null,
    title: null,
    points: input.pts ?? input.points ?? null,
    stem: input.stem || "",
    promptEnd: input.promptEnd ?? null,
    leadIn: input.leadIn ?? null,
    diagramKey: input.diagram ?? null,
    svg: input.svg ?? null,
    payloadJson: JSON.stringify(payload),
    solutionHtml: input.solutionHtml ?? input.solution ?? "",
    createdAt: now,
    updatedAt: now,
  };
}

function buildPart2Insert(
  slug: string,
  input: z.infer<typeof part2ProblemInputSchema>,
  fallbackNum: number,
  now: string
) {
  const num = input.num ?? fallbackNum;
  const fields = input.fields || [];
  const totalPts =
    input.totalPts ??
    input.points ??
    fields.reduce((acc, f) => acc + (Number(f.pts) || 0), 0);
  const part2Id = input.part2Id || input.id || `P${num}`;

  return {
    id: input.dbId || randomUUID(),
    examSlug: slug,
    section: "part2" as const,
    num,
    part2Id,
    title: input.title,
    points: totalPts,
    stem: input.stem || "",
    promptEnd: null,
    leadIn: null,
    diagramKey: input.diagram ?? null,
    svg: input.svg ?? null,
    payloadJson: JSON.stringify({ fields }),
    solutionHtml: input.solutionHtml ?? input.solution ?? "",
    createdAt: now,
    updatedAt: now,
  };
}

function chunkRows<T>(rows: T[], size = 40): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < rows.length; i += size) chunks.push(rows.slice(i, i + size));
  return chunks;
}

async function insertQuestionRowsInChunks(
  rows: Array<typeof questions.$inferInsert>
) {
  if (rows.length === 0) return;
  const db = await ensureDb();
  for (const chunk of chunkRows(rows)) {
    await db.insert(questions).values(chunk);
  }
}

export async function getExamMetaBySlug(slug: string): Promise<ExamSummary | null> {
  let row: ExamRow | undefined;
  try {
    [row] = await getDb().select().from(exams).where(eq(exams.slug, slug)).limit(1);
  } catch (err) {
    if (!isSchemaMismatchError(err)) throw err;
    await ensureDb();
    [row] = await getDb().select().from(exams).where(eq(exams.slug, slug)).limit(1);
  }
  if (!row) return null;
  if (!row.archivedAt && isExamExpired(row.expiresAt)) {
    await archiveExam(row.slug);
    [row] = await getDb().select().from(exams).where(eq(exams.slug, slug)).limit(1);
    if (!row) return null;
  }
  return rowToExamSummary(row, 0, 0, 0);
}

export function getDefaultExpiresAt(days = 7): string {
  const utc7Ms = Date.now() + 7 * 60 * 60 * 1000 + days * 24 * 60 * 60 * 1000;
  return new Date(utc7Ms).toISOString().slice(0, 10);
}

export async function upsertExamWithStatus(
  input: z.infer<typeof createExamSchema>
): Promise<{ exam: ExamDetail; isNew: boolean }> {
  const db = await ensureDb();
  const now = new Date().toISOString();
  const dateStr = input.date || now.slice(0, 10);
  const storageKey =
    input.storageKey || `${input.slug.replace(/-/g, "_")}_mobile_exam_v1`;

  const [existing] = await db
    .select({
      createdAt: exams.createdAt,
      archivedAt: exams.archivedAt,
      expiresAt: exams.expiresAt,
      examPdfUrl: exams.examPdfUrl,
      solutionsPdfUrl: exams.solutionsPdfUrl,
    })
    .from(exams)
    .where(eq(exams.slug, input.slug))
    .limit(1);

  const isNew = !existing;
  const resolvedExpiresAt =
    input.expiresAt !== undefined
      ? input.expiresAt
      : existing
        ? (existing.expiresAt ?? null)
        : getDefaultExpiresAt(7);

  const shouldArchiveNow =
    Boolean(input.archivedAt) || isExamExpired(resolvedExpiresAt);

  const examValues = {
    slug: input.slug,
    title: input.title,
    subtitle: input.subtitle ?? "",
    subject: input.subject,
    level: input.level ?? "",
    formatSummary: input.formatSummary || input.summary || "",
    summary: input.summary || input.formatSummary || "",
    lang: input.lang ?? "th",
    mode: input.mode,
    totalPoints: input.totalPoints ?? 100,
    pointsEach: input.pointsEach ?? null,
    questionPrefix: input.questionPrefix ?? null,
    defaultLeadIn: input.defaultLeadIn ?? null,
    instructionsHtml: input.instructionsHtml ?? "",
    part1Title: input.part1Title ?? null,
    part1Meta: input.part1Meta ?? null,
    part2Title: input.part2Title ?? null,
    part2Meta: input.part2Meta ?? null,
    choiceLabelsJson: input.choiceLabels ? JSON.stringify(input.choiceLabels) : null,
    iboPointsJson: input.iboPointsByCorrect
      ? JSON.stringify(input.iboPointsByCorrect)
      : null,
    diagramsJson: JSON.stringify(input.diagrams ?? {}),
    tagsJson: JSON.stringify(input.tags ?? []),
    storageKey,
    examPdfUrl: shouldArchiveNow ? "" : (input.examPdfUrl ?? existing?.examPdfUrl ?? ""),
    solutionsPdfUrl: shouldArchiveNow ? "" : (input.solutionsPdfUrl ?? existing?.solutionsPdfUrl ?? ""),
    date: dateStr,
    expiresAt: resolvedExpiresAt,
    archivedAt: shouldArchiveNow
      ? input.archivedAt || existing?.archivedAt || now
      : null,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };

  const { createdAt: _createdAt, ...changedValues } = examValues;
  const saveExam = db
    .insert(exams)
    .values(examValues)
    .onConflictDoUpdate({ target: exams.slug, set: changedValues });

  if (input.questions === undefined && input.part2 === undefined) {
    await saveExam;
  } else {
    // Question lists replace the old ones. One transaction, so two uploads of the same exam
    // can't mix their questions and a failed upload leaves the old exam as it was.
    const rows = [
      ...(input.questions ?? []).map((q, i) => buildPart1Insert(input.slug, q, i + 1, now)),
      ...(input.part2 ?? []).map((p, i) => buildPart2Insert(input.slug, p, i + 1, now)),
    ];
    await db.batch([
      saveExam,
      db.delete(questions).where(eq(questions.examSlug, input.slug)),
      ...chunkRows(rows).map((chunk) => db.insert(questions).values(chunk)),
    ]);
  }

  const result = await getExamBySlug(input.slug);
  if (!result) throw new Error("Failed to load exam after upsert");
  return { exam: result, isNew };
}

export async function upsertExam(
  input: z.infer<typeof createExamSchema>
): Promise<ExamDetail> {
  const { exam } = await upsertExamWithStatus(input);
  return exam;
}

export async function updateExamMeta(
  slug: string,
  patch: z.infer<typeof updateExamSchema>
): Promise<ExamDetail | null> {
  const db = await ensureDb();
  const [existing] = await db
    .select()
    .from(exams)
    .where(eq(exams.slug, slug))
    .limit(1);
  if (!existing) return null;

  const now = new Date().toISOString();
  const updates: Partial<typeof exams.$inferInsert> = { updatedAt: now };

  if (patch.title !== undefined) updates.title = patch.title;
  if (patch.subtitle !== undefined) updates.subtitle = patch.subtitle;
  if (patch.subject !== undefined) updates.subject = patch.subject;
  if (patch.level !== undefined) updates.level = patch.level;
  if (patch.formatSummary !== undefined) updates.formatSummary = patch.formatSummary;
  if (patch.summary !== undefined) updates.summary = patch.summary;
  if (patch.lang !== undefined) updates.lang = patch.lang;
  if (patch.mode !== undefined) updates.mode = patch.mode;
  if (patch.totalPoints !== undefined) updates.totalPoints = patch.totalPoints;
  if (patch.pointsEach !== undefined) updates.pointsEach = patch.pointsEach;
  if (patch.questionPrefix !== undefined) updates.questionPrefix = patch.questionPrefix;
  if (patch.defaultLeadIn !== undefined) updates.defaultLeadIn = patch.defaultLeadIn;
  if (patch.instructionsHtml !== undefined) updates.instructionsHtml = patch.instructionsHtml;
  if (patch.part1Title !== undefined) updates.part1Title = patch.part1Title;
  if (patch.part1Meta !== undefined) updates.part1Meta = patch.part1Meta;
  if (patch.part2Title !== undefined) updates.part2Title = patch.part2Title;
  if (patch.part2Meta !== undefined) updates.part2Meta = patch.part2Meta;
  if (patch.choiceLabels !== undefined) {
    updates.choiceLabelsJson = patch.choiceLabels
      ? JSON.stringify(patch.choiceLabels)
      : null;
  }
  if (patch.iboPointsByCorrect !== undefined) {
    updates.iboPointsJson = patch.iboPointsByCorrect
      ? JSON.stringify(patch.iboPointsByCorrect)
      : null;
  }
  if (patch.diagrams !== undefined) {
    const merged = {
      ...safeParseJson<Record<string, string>>(existing.diagramsJson, {}),
      ...patch.diagrams,
    };
    updates.diagramsJson = JSON.stringify(merged);
  }
  if (patch.tags !== undefined) updates.tagsJson = JSON.stringify(patch.tags);
  if (patch.storageKey !== undefined) updates.storageKey = patch.storageKey;
  if (patch.examPdfUrl !== undefined) updates.examPdfUrl = patch.examPdfUrl;
  if (patch.solutionsPdfUrl !== undefined) updates.solutionsPdfUrl = patch.solutionsPdfUrl;
  if (patch.date !== undefined) updates.date = patch.date;
  if (patch.expiresAt !== undefined) updates.expiresAt = patch.expiresAt;
  if (patch.archivedAt !== undefined) updates.archivedAt = patch.archivedAt;

  await db.update(exams).set(updates).where(eq(exams.slug, slug));

  // If the new expiresAt is already past or archivedAt was set, permanently delete PDFs
  const nextExpiresAt =
    patch.expiresAt !== undefined ? patch.expiresAt : existing.expiresAt;
  const nextArchivedAt =
    patch.archivedAt !== undefined ? patch.archivedAt : existing.archivedAt;
  if (nextArchivedAt || isExamExpired(nextExpiresAt)) {
    return archiveExam(slug);
  }

  return getExamBySlug(slug);
}

export async function deleteExam(slug: string): Promise<boolean> {
  const db = await ensureDb();
  const [existing] = await db
    .select({
      slug: exams.slug,
      examPdfUrl: exams.examPdfUrl,
      solutionsPdfUrl: exams.solutionsPdfUrl,
    })
    .from(exams)
    .where(eq(exams.slug, slug))
    .limit(1);
  if (!existing) return false;
  await Promise.all([
    permanentlyDeletePdfUrl(existing.examPdfUrl),
    permanentlyDeletePdfUrl(existing.solutionsPdfUrl),
  ]);
  await db.delete(questions).where(eq(questions.examSlug, slug));
  await db.delete(exams).where(eq(exams.slug, slug));
  return true;
}

export async function addQuestionsToExam(
  slug: string,
  items: Array<z.infer<typeof unifiedQuestionInputSchema>>
): Promise<Array<Part1Question | Part2Problem> | null> {
  const db = await ensureDb();
  const [existing] = await db
    .select({ slug: exams.slug })
    .from(exams)
    .where(eq(exams.slug, slug))
    .limit(1);
  if (!existing) return null;

  const existingQs = await db
    .select({ section: questions.section, num: questions.num })
    .from(questions)
    .where(eq(questions.examSlug, slug));

  let maxPart1 = 0;
  let maxPart2 = 0;
  for (const q of existingQs) {
    if (q.section === "part2") maxPart2 = Math.max(maxPart2, q.num);
    else maxPart1 = Math.max(maxPart1, q.num);
  }

  const now = new Date().toISOString();
  const toInsert: Array<typeof questions.$inferInsert> = [];

  for (const item of items) {
    if (item.section === "part2") {
      maxPart2 += 1;
      toInsert.push(buildPart2Insert(slug, item, maxPart2, now));
    } else {
      maxPart1 += 1;
      toInsert.push(buildPart1Insert(slug, item, maxPart1, now));
    }
  }

  await insertQuestionRowsInChunks(toInsert);
  await db.update(exams).set({ updatedAt: now }).where(eq(exams.slug, slug));

  return toInsert.map((r) =>
    r.section === "part2"
      ? rowToPart2(r as QuestionRow)
      : rowToPart1(r as QuestionRow)
  );
}

export async function updateQuestionById(
  slug: string,
  questionId: string,
  patch: z.infer<typeof updateQuestionSchema>
): Promise<Part1Question | Part2Problem | null> {
  const db = await ensureDb();
  const [existing] = await db
    .select()
    .from(questions)
    .where(and(eq(questions.examSlug, slug), eq(questions.id, questionId)))
    .limit(1);
  if (!existing) return null;

  const now = new Date().toISOString();
  const payload = safeParseJson<Record<string, unknown>>(existing.payloadJson, {});

  if (patch.choices !== undefined) payload.choices = patch.choices;
  if (patch.labels !== undefined) payload.labels = patch.labels;
  if (patch.statements !== undefined) payload.statements = patch.statements;
  if (patch.answer !== undefined) payload.answer = patch.answer;
  if (patch.stmts !== undefined) payload.stmts = patch.stmts;
  if (patch.fields !== undefined) payload.fields = patch.fields;

  const updates: Partial<typeof questions.$inferInsert> = {
    payloadJson: JSON.stringify(payload),
    updatedAt: now,
  };

  if (patch.section !== undefined) updates.section = patch.section;
  if (patch.num !== undefined) updates.num = patch.num;
  if (patch.part2Id !== undefined) updates.part2Id = patch.part2Id;
  if (patch.title !== undefined) updates.title = patch.title;
  if (patch.pts !== undefined || patch.points !== undefined || patch.totalPts !== undefined) {
    updates.points = patch.pts ?? patch.points ?? patch.totalPts ?? null;
  }
  if (patch.stem !== undefined) updates.stem = patch.stem;
  if (patch.promptEnd !== undefined) updates.promptEnd = patch.promptEnd;
  if (patch.leadIn !== undefined) updates.leadIn = patch.leadIn;
  if (patch.diagram !== undefined) updates.diagramKey = patch.diagram;
  if (patch.svg !== undefined) updates.svg = patch.svg;
  if (patch.solutionHtml !== undefined || patch.solution !== undefined) {
    updates.solutionHtml = patch.solutionHtml ?? patch.solution ?? "";
  }

  await db
    .update(questions)
    .set(updates)
    .where(and(eq(questions.examSlug, slug), eq(questions.id, questionId)));
  await db.update(exams).set({ updatedAt: now }).where(eq(exams.slug, slug));

  const [updated] = await db
    .select()
    .from(questions)
    .where(eq(questions.id, questionId))
    .limit(1);
  if (!updated) return null;
  return updated.section === "part2" ? rowToPart2(updated) : rowToPart1(updated);
}

export async function deleteQuestionById(
  slug: string,
  questionId: string
): Promise<boolean> {
  const db = await ensureDb();
  const [existing] = await db
    .select({ id: questions.id })
    .from(questions)
    .where(and(eq(questions.examSlug, slug), eq(questions.id, questionId)))
    .limit(1);
  if (!existing) return false;

  await db
    .delete(questions)
    .where(and(eq(questions.examSlug, slug), eq(questions.id, questionId)));
  await db
    .update(exams)
    .set({ updatedAt: new Date().toISOString() })
    .where(eq(exams.slug, slug));
  return true;
}
