import fs from "node:fs";
import path from "node:path";
import { upsertExam } from "../src/lib/exam-service";
import type { z } from "zod";
import type { createExamSchema } from "../src/lib/validation";

interface ArchiveManifestEntry {
  slug: string;
  title: string;
  subtitle?: string;
  subject: string;
  level?: string;
  formatSummary?: string;
  questionCount?: number;
  storageKey?: string;
  date?: string;
  tags?: string[];
  mobileUrl?: string;
  examPdf?: string;
  solutionsPdf?: string;
}

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  }
}

function extractExamData(htmlPath: string): Record<string, unknown> {
  const html = fs.readFileSync(htmlPath, "utf8");
  const match = html.match(
    /\/\* EXAM_DATA_START \*\/([\s\S]*?)\/\* EXAM_DATA_END \*\//
  );
  if (!match) {
    throw new Error(`No EXAM_DATA_START/END block found in ${htmlPath}`);
  }
  const fn = new Function(
    `${match[1]}; return typeof EXAM_DATA !== "undefined" ? EXAM_DATA : null;`
  );
  const data = fn();
  if (!data || typeof data !== "object") {
    throw new Error(`EXAM_DATA evaluated to null in ${htmlPath}`);
  }
  return data as Record<string, unknown>;
}

async function main() {
  loadEnvLocal();

  const archiveDir =
    process.argv[2] ||
    path.resolve(process.cwd(), "..", "mock-exam-archive");
  const manifestPath = path.join(archiveDir, "exams.json");

  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Archive manifest not found: ${manifestPath}`);
  }

  const manifest = JSON.parse(
    fs.readFileSync(manifestPath, "utf8")
  ) as ArchiveManifestEntry[];

  console.log(`Found ${manifest.length} exams in ${manifestPath}`);

  for (const entry of manifest) {
    const slug = entry.slug;
    const htmlPath = path.join(archiveDir, "exams", slug, "index.html");
    if (!fs.existsSync(htmlPath)) {
      console.warn(`Skipping ${slug}: missing ${htmlPath}`);
      continue;
    }

    const raw = extractExamData(htmlPath);

    // Copy PDFs to public/pdfs/<slug>/
    const pdfDestDir = path.join(process.cwd(), "public", "pdfs", slug);
    fs.mkdirSync(pdfDestDir, { recursive: true });

    let examPdfUrl = "";
    let solutionsPdfUrl = "";

    const srcExamPdf = path.join(archiveDir, "exams", slug, "exam.pdf");
    if (fs.existsSync(srcExamPdf)) {
      fs.copyFileSync(srcExamPdf, path.join(pdfDestDir, "exam.pdf"));
      examPdfUrl = `/pdfs/${slug}/exam.pdf`;
    }

    const srcSolPdf = path.join(archiveDir, "exams", slug, "solutions.pdf");
    if (fs.existsSync(srcSolPdf)) {
      fs.copyFileSync(srcSolPdf, path.join(pdfDestDir, "solutions.pdf"));
      solutionsPdfUrl = `/pdfs/${slug}/solutions.pdf`;
    }

    // Normalize iboPointsByCorrect keys to strings
    let iboMap: Record<string, number> | null = null;
    if (raw.iboPointsByCorrect && typeof raw.iboPointsByCorrect === "object") {
      iboMap = {};
      for (const [k, v] of Object.entries(
        raw.iboPointsByCorrect as Record<string, unknown>
      )) {
        iboMap[String(k)] = Number(v);
      }
    }

    const rawQuestions = Array.isArray(raw.questions)
      ? (raw.questions as Array<Record<string, unknown>>)
      : [];
    const rawPart2 = Array.isArray(raw.part2)
      ? (raw.part2 as Array<Record<string, unknown>>)
      : [];

    const payload: z.infer<typeof createExamSchema> = {
      slug,
      title: String(entry.title || raw.title || slug),
      subtitle: String(entry.subtitle || raw.subtitle || ""),
      subject: String(entry.subject || "General"),
      level: String(entry.level || ""),
      formatSummary: String(entry.formatSummary || raw.summary || ""),
      summary: String(raw.summary || entry.formatSummary || ""),
      lang: raw.lang === "en" ? "en" : "th",
      mode:
        raw.mode === "mtf" || raw.mode === "mixed" || raw.mode === "mcq"
          ? raw.mode
          : "mcq",
      totalPoints: Number(raw.totalPoints) || 100,
      pointsEach:
        raw.pointsEach != null ? Number(raw.pointsEach) : null,
      questionPrefix:
        raw.questionPrefix != null ? String(raw.questionPrefix) : null,
      defaultLeadIn:
        raw.defaultLeadIn != null ? String(raw.defaultLeadIn) : null,
      instructionsHtml: String(raw.instructionsHtml || ""),
      part1Title: raw.part1Title != null ? String(raw.part1Title) : null,
      part1Meta: raw.part1Meta != null ? String(raw.part1Meta) : null,
      part2Title: raw.part2Title != null ? String(raw.part2Title) : null,
      part2Meta: raw.part2Meta != null ? String(raw.part2Meta) : null,
      choiceLabels: Array.isArray(raw.choiceLabels)
        ? (raw.choiceLabels as (string | number)[])
        : null,
      iboPointsByCorrect: iboMap,
      diagrams:
        raw.diagrams && typeof raw.diagrams === "object"
          ? (raw.diagrams as Record<string, string>)
          : {},
      tags: Array.isArray(entry.tags) ? entry.tags : [],
      storageKey: String(
        entry.storageKey ||
          raw.storageKey ||
          `${slug.replace(/-/g, "_")}_mobile_exam_v1`
      ),
      examPdfUrl,
      solutionsPdfUrl,
      date: entry.date || new Date().toISOString().slice(0, 10),
      questions: rawQuestions.map((q, idx) => ({
        num: Number(q.num) || idx + 1,
        pts:
          q.pts != null
            ? Number(q.pts)
            : q.points != null
              ? Number(q.points)
              : undefined,
        stem: String(q.stem || ""),
        statements: Array.isArray(q.statements)
          ? (q.statements as string[])
          : undefined,
        promptEnd: q.promptEnd != null ? String(q.promptEnd) : undefined,
        leadIn: q.leadIn != null ? String(q.leadIn) : undefined,
        diagram: q.diagram != null ? String(q.diagram) : undefined,
        svg: q.svg != null ? String(q.svg) : undefined,
        choices: Array.isArray(q.choices) ? (q.choices as string[]) : undefined,
        labels: Array.isArray(q.labels)
          ? (q.labels as (string | number)[])
          : undefined,
        answer:
          q.answer !== undefined
            ? (q.answer as string | number)
            : undefined,
        stmts: Array.isArray(q.stmts)
          ? (q.stmts as Array<{
              label: string;
              html: string;
              key: "T" | "F";
              expHtml?: string;
            }>)
          : undefined,
        solutionHtml: String(q.solutionHtml || q.solution || ""),
      })),
      part2: rawPart2.map((p, idx) => ({
        id: String(p.id || `P${idx + 1}`),
        num: idx + 1,
        part2Id: String(p.id || `P${idx + 1}`),
        title: String(p.title || `Problem ${idx + 1}`),
        totalPts: Number(p.totalPts) || 0,
        stem: String(p.stem || ""),
        diagram: p.diagram != null ? String(p.diagram) : undefined,
        svg: p.svg != null ? String(p.svg) : undefined,
        fields: Array.isArray(p.fields)
          ? (p.fields as z.infer<typeof createExamSchema>["part2"] extends
              | Array<infer U>
              | undefined
              ? U extends { fields: infer F }
                ? F
                : never
              : never)
          : [],
        solutionHtml: String(p.solutionHtml || p.solution || ""),
      })),
    };

    const saved = await upsertExam(payload);
    console.log(
      `Migrated ${saved.slug}: mode=${saved.mode}, part1=${saved.part1Count}, part2=${saved.part2Count}, pdfs=${Boolean(saved.examPdfUrl)}/${Boolean(saved.solutionsPdfUrl)}`
    );
  }

  console.log("Migration complete!");
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
