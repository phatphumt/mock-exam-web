import { NextResponse, type NextRequest } from "next/server";
import { requireManager } from "@/lib/auth";
import { archiveExam } from "@/lib/exam-service";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

type RouteContext = { params: Promise<{ slug: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  const authError = await requireManager(request);
  if (authError) return authError;

  try {
    const { slug } = await context.params;
    const archived = await archiveExam(slug);
    if (!archived) {
      return NextResponse.json({ error: "Exam not found" }, { status: 404 });
    }
    return NextResponse.json({
      ok: true,
      slug: archived.slug,
      archivedAt: archived.archivedAt,
      pdfsDeleted: true,
      exam: archived,
    });
  } catch (err) {
    console.error("POST /api/exams/[slug]/archive error:", err);
    return NextResponse.json(
      { error: "Failed to archive exam" },
      { status: 500 }
    );
  }
}
