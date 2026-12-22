import { after, NextResponse } from "next/server";
import { requireApiKey } from "@/lib/auth";
import {
  notifyDiscordExamUpdate,
  shouldNotifyFromRequest,
} from "@/lib/discord-webhook";
import { listExams, upsertExamWithStatus } from "@/lib/exam-service";
import { getExamWarnings } from "@/lib/exam-warnings";
import { INVALID_JSON, readJson } from "@/lib/read-json";
import { revalidateExamCaches } from "@/lib/revalidate";
import { createExamSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const subject = searchParams.get("subject") || undefined;
    const q = searchParams.get("q") || undefined;
    const rawStatus = searchParams.get("status");
    const status =
      rawStatus === "active" || rawStatus === "archived" || rawStatus === "all"
        ? rawStatus
        : undefined;
    const exams = await listExams({ subject, q, status });
    return NextResponse.json({ exams, count: exams.length });
  } catch (err) {
    console.error("GET /api/exams error:", err);
    return NextResponse.json(
      { error: "Failed to list exams" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const authError = requireApiKey(request);
  if (authError) return authError;

  try {
    const body = await readJson(request);
    if (body === undefined) {
      return NextResponse.json(INVALID_JSON, { status: 400 });
    }
    const parsed = createExamSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid exam payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { exam, isNew } = await upsertExamWithStatus(parsed.data);
    revalidateExamCaches(exam.slug);

    if (shouldNotifyFromRequest(request) && !exam.isArchived) {
      after(() =>
        notifyDiscordExamUpdate({
          exam,
          event: isNew ? "created" : "updated",
        })
      );
    }

    return NextResponse.json(
      { ok: true, slug: exam.slug, isNew, warnings: getExamWarnings(exam), exam },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/exams error:", err);
    return NextResponse.json(
      { error: "Failed to save exam" },
      { status: 500 }
    );
  }
}
