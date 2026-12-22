import { after, NextResponse, type NextRequest } from "next/server";
import { requireApiKey, requireManager } from "@/lib/auth";
import {
  notifyDiscordExamUpdate,
  shouldNotifyFromRequest,
} from "@/lib/discord-webhook";
import {
  deleteExam,
  getExamBySlug,
  getExamMetaBySlug,
  updateExamMeta,
} from "@/lib/exam-service";
import { INVALID_JSON, readJson } from "@/lib/read-json";
import { revalidateExamCaches } from "@/lib/revalidate";
import { updateExamSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(request: Request, context: RouteContext) {
  try {
    const { slug } = await context.params;
    const { searchParams } = new URL(request.url);
    if (searchParams.get("metaOnly") === "1") {
      const meta = await getExamMetaBySlug(slug);
      if (!meta) {
        return NextResponse.json({ error: "Exam not found" }, { status: 404 });
      }
      return NextResponse.json(
        { exam: meta },
        {
          headers: {
            // Lets the PDF middleware gate hit the CDN instead of the DB on every request
            "Cache-Control": "public, s-maxage=60, stale-while-revalidate=600",
          },
        }
      );
    }
    const exam = await getExamBySlug(slug);
    if (!exam) {
      return NextResponse.json({ error: "Exam not found" }, { status: 404 });
    }
    return NextResponse.json({ exam });
  } catch (err) {
    console.error("GET /api/exams/[slug] error:", err);
    return NextResponse.json(
      { error: "Failed to load exam" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const authError = await requireManager(request);
  if (authError) return authError;

  try {
    const { slug } = await context.params;
    const body = await readJson(request);
    if (body === undefined) {
      return NextResponse.json(INVALID_JSON, { status: 400 });
    }
    const parsed = updateExamSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid exam update payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const updated = await updateExamMeta(slug, parsed.data);
    if (!updated) {
      return NextResponse.json({ error: "Exam not found" }, { status: 404 });
    }
    revalidateExamCaches(slug);

    const changedKeys = Object.keys(parsed.data).filter((k) => k !== "archivedAt");
    if (shouldNotifyFromRequest(request) && !updated.isArchived && changedKeys.length > 0) {
      after(() =>
        notifyDiscordExamUpdate({
          exam: updated,
          event: "updated",
        })
      );
    }

    return NextResponse.json({ ok: true, exam: updated });
  } catch (err) {
    console.error("PATCH /api/exams/[slug] error:", err);
    return NextResponse.json(
      { error: "Failed to update exam" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  const authError = requireApiKey(request);
  if (authError) return authError;

  try {
    const { slug } = await context.params;
    const deleted = await deleteExam(slug);
    if (!deleted) {
      return NextResponse.json({ error: "Exam not found" }, { status: 404 });
    }
    revalidateExamCaches(slug);
    return NextResponse.json({ ok: true, deleted: slug });
  } catch (err) {
    console.error("DELETE /api/exams/[slug] error:", err);
    return NextResponse.json(
      { error: "Failed to delete exam" },
      { status: 500 }
    );
  }
}
