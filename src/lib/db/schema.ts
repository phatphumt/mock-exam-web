import { sqliteTable, text, integer, real, index } from "drizzle-orm/sqlite-core";

export const exams = sqliteTable("exams", {
  slug: text("slug").primaryKey(),
  title: text("title").notNull(),
  subtitle: text("subtitle").notNull().default(""),
  subject: text("subject").notNull(),
  level: text("level").notNull().default(""),
  formatSummary: text("format_summary").notNull().default(""),
  summary: text("summary").notNull().default(""),
  lang: text("lang").notNull().default("th"),
  mode: text("mode").notNull().default("mcq"),
  totalPoints: real("total_points").notNull().default(100),
  pointsEach: real("points_each"),
  questionPrefix: text("question_prefix"),
  defaultLeadIn: text("default_lead_in"),
  instructionsHtml: text("instructions_html").notNull().default(""),
  part1Title: text("part1_title"),
  part1Meta: text("part1_meta"),
  part2Title: text("part2_title"),
  part2Meta: text("part2_meta"),
  choiceLabelsJson: text("choice_labels_json"),
  iboPointsJson: text("ibo_points_json"),
  diagramsJson: text("diagrams_json").notNull().default("{}"),
  tagsJson: text("tags_json").notNull().default("[]"),
  storageKey: text("storage_key").notNull(),
  examPdfUrl: text("exam_pdf_url").notNull().default(""),
  solutionsPdfUrl: text("solutions_pdf_url").notNull().default(""),
  date: text("date").notNull(),
  expiresAt: text("expires_at"),
  archivedAt: text("archived_at"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const questions = sqliteTable(
  "questions",
  {
    id: text("id").primaryKey(),
    examSlug: text("exam_slug")
      .notNull()
      .references(() => exams.slug, { onDelete: "cascade" }),
    section: text("section").notNull().default("part1"),
    num: integer("num").notNull(),
    part2Id: text("part2_id"),
    title: text("title"),
    points: real("points"),
    stem: text("stem").notNull().default(""),
    promptEnd: text("prompt_end"),
    leadIn: text("lead_in"),
    diagramKey: text("diagram_key"),
    svg: text("svg"),
    payloadJson: text("payload_json").notNull().default("{}"),
    solutionHtml: text("solution_html").notNull().default(""),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("questions_exam_section_num_idx").on(table.examSlug, table.section, table.num),
  ]
);

/** Wrong PIN tries per visitor; see lib/pin-attempts.ts */
export const pinAttempts = sqliteTable("pin_attempts", {
  visitor: text("visitor").primaryKey(),
  tries: integer("tries").notNull(),
  resetsAt: integer("resets_at").notNull(),
});

export type ExamRow = typeof exams.$inferSelect;
export type QuestionRow = typeof questions.$inferSelect;
