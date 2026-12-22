import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";

let clientInstance: Client | null = null;
let dbInstance: LibSQLDatabase<typeof schema> | null = null;
let initializedPromise: Promise<void> | null = null;

function getDatabaseUrl(): string {
  const url = process.env.DATABASE_URL?.trim();
  if (url) return url;
  return "file:./data/exams.db";
}

function ensureLocalDir(url: string) {
  if (!url.startsWith("file:")) return;
  const rawPath = url.replace(/^file:/, "");
  if (rawPath === ":memory:") return;
  const resolved = path.isAbsolute(rawPath)
    ? rawPath
    : path.resolve(process.cwd(), rawPath);
  const dir = path.dirname(resolved);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export function getLibsqlClient(): Client {
  if (!clientInstance) {
    const url = getDatabaseUrl();
    ensureLocalDir(url);
    clientInstance = createClient({
      url,
      authToken: process.env.DATABASE_AUTH_TOKEN?.trim() || undefined,
    });
  }
  return clientInstance;
}

export function getDb(): LibSQLDatabase<typeof schema> {
  if (!dbInstance) {
    dbInstance = drizzle(getLibsqlClient(), { schema });
  }
  return dbInstance;
}

export async function ensureDb(): Promise<LibSQLDatabase<typeof schema>> {
  const client = getLibsqlClient();
  if (!initializedPromise) {
    initializedPromise = client
      .batch(
        [
          "PRAGMA foreign_keys = ON;",
          `CREATE TABLE IF NOT EXISTS exams (
            slug TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            subtitle TEXT NOT NULL DEFAULT '',
            subject TEXT NOT NULL,
            level TEXT NOT NULL DEFAULT '',
            format_summary TEXT NOT NULL DEFAULT '',
            summary TEXT NOT NULL DEFAULT '',
            lang TEXT NOT NULL DEFAULT 'th',
            mode TEXT NOT NULL DEFAULT 'mcq',
            total_points REAL NOT NULL DEFAULT 100,
            points_each REAL,
            question_prefix TEXT,
            default_lead_in TEXT,
            instructions_html TEXT NOT NULL DEFAULT '',
            part1_title TEXT,
            part1_meta TEXT,
            part2_title TEXT,
            part2_meta TEXT,
            choice_labels_json TEXT,
            ibo_points_json TEXT,
            diagrams_json TEXT NOT NULL DEFAULT '{}',
            tags_json TEXT NOT NULL DEFAULT '[]',
            storage_key TEXT NOT NULL,
            exam_pdf_url TEXT NOT NULL DEFAULT '',
            solutions_pdf_url TEXT NOT NULL DEFAULT '',
            date TEXT NOT NULL,
            expires_at TEXT,
            archived_at TEXT,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
          );`,
          `CREATE TABLE IF NOT EXISTS questions (
            id TEXT PRIMARY KEY,
            exam_slug TEXT NOT NULL REFERENCES exams(slug) ON DELETE CASCADE,
            section TEXT NOT NULL DEFAULT 'part1',
            num INTEGER NOT NULL,
            part2_id TEXT,
            title TEXT,
            points REAL,
            stem TEXT NOT NULL DEFAULT '',
            prompt_end TEXT,
            lead_in TEXT,
            diagram_key TEXT,
            svg TEXT,
            payload_json TEXT NOT NULL DEFAULT '{}',
            solution_html TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
          );`,
          `CREATE INDEX IF NOT EXISTS questions_exam_section_num_idx
          ON questions (exam_slug, section, num);`,
          `CREATE TABLE IF NOT EXISTS pin_attempts (
            visitor TEXT PRIMARY KEY,
            tries INTEGER NOT NULL,
            resets_at INTEGER NOT NULL
          );`,
        ],
        "write"
      )
      .then(async () => {
        // Idempotently add expiry/archive columns on existing databases
        for (const ddl of [
          "ALTER TABLE exams ADD COLUMN expires_at TEXT;",
          "ALTER TABLE exams ADD COLUMN archived_at TEXT;",
        ]) {
          try {
            await client.execute(ddl);
          } catch {
            // Column already exists
          }
        }
      });
  }
  await initializedPromise;
  return getDb();
}

export function isSchemaMismatchError(err: unknown): boolean {
  const msg = String(err instanceof Error ? err.message : err || "").toLowerCase();
  return msg.includes("no such table") || msg.includes("no such column");
}
