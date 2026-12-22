import { NextResponse } from "next/server";
import { requireApiKey } from "@/lib/auth";
import { deleteQuestionById, updateQuestionById } from "@/lib/exam-service";
import { INVALID_JSON, readJson } from "@/lib/read-json";
import { revalidateExamCaches } from "@/lib/revalidate";
import { updateQuestionSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

type RouteContext = { params: Promise<{ slug: string; questionId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const authError = requireApiKey(request);
  if (authError) return authError;

  try {
    const { slug, questionId } = await context.params;
    const body = await readJson(request);
    if (body === undefined) {
      return NextResponse.json(INVALID_JSON, { status: 400 });
    }
    const parsed = updateQuestionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid question update payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const updated = await updateQuestionById(slug, questionId, parsed.data);
    if (!updated) {
      return NextResponse.json({ error: "Question not found" }, { status: 404 });
    }
    revalidateExamCaches(slug);
    return NextResponse.json({ ok: true, question: updated });
  } catch (err) {
    console.error("PATCH /api/exams/[slug]/questions/[questionId] error:", err);
    return NextResponse.json(
      { error: "Failed to update question" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  const authError = requireApiKey(request);
  if (authError) return authError;

  try {
    const { slug, questionId } = await context.params;
    const deleted = await deleteQuestionById(slug, questionId);
    if (!deleted) {
      return NextResponse.json({ error: "Question not found" }, { status: 404 });
    }
    revalidateExamCaches(slug);
    return NextResponse.json({ ok: true, deleted: questionId });
  } catch (err) {
    console.error("DELETE /api/exams/[slug]/questions/[questionId] error:", err);
    return NextResponse.json(
      { error: "Failed to delete question" },
      { status: 500 }
    );
  }
}
