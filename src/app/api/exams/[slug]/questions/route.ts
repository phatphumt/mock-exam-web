import { after, NextResponse } from "next/server";
import { requireApiKey } from "@/lib/auth";
import {
  notifyDiscordExamUpdate,
  shouldNotifyFromRequest,
} from "@/lib/discord-webhook";
import { addQuestionsToExam, getExamBySlug } from "@/lib/exam-service";
import { INVALID_JSON, readJson } from "@/lib/read-json";
import { revalidateExamCaches } from "@/lib/revalidate";
import { addQuestionsBodySchema } from "@/lib/validation";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(request: Request, context: RouteContext) {
  try {
    const { slug } = await context.params;
    const exam = await getExamBySlug(slug);
    if (!exam) {
      return NextResponse.json({ error: "Exam not found" }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const section = searchParams.get("section");
    if (section === "part1") {
      return NextResponse.json({ questions: exam.questions, count: exam.questions.length });
    }
    if (section === "part2") {
      return NextResponse.json({ part2: exam.part2, count: exam.part2.length });
    }
    return NextResponse.json({
      questions: exam.questions,
      part2: exam.part2,
      count: exam.questions.length + exam.part2.length,
    });
  } catch (err) {
    console.error("GET /api/exams/[slug]/questions error:", err);
    return NextResponse.json(
      { error: "Failed to list questions" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request, context: RouteContext) {
  const authError = requireApiKey(request);
  if (authError) return authError;

  try {
    const { slug } = await context.params;
    const body = await readJson(request);
    if (body === undefined) {
      return NextResponse.json(INVALID_JSON, { status: 400 });
    }
    const parsed = addQuestionsBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid question payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const items = Array.isArray(parsed.data)
      ? parsed.data
      : "questions" in parsed.data
        ? parsed.data.questions
        : [parsed.data];

    const created = await addQuestionsToExam(slug, items);
    if (!created) {
      return NextResponse.json({ error: "Exam not found" }, { status: 404 });
    }
    revalidateExamCaches(slug);

    if (shouldNotifyFromRequest(request)) {
      const updatedExam = await getExamBySlug(slug);
      if (updatedExam && !updatedExam.isArchived) {
        after(() =>
          notifyDiscordExamUpdate({
            exam: updatedExam,
            event: "questions_added",
            note: `${created.length} new question${created.length === 1 ? "" : "s"} added.`,
          })
        );
      }
    }

    return NextResponse.json(
      { ok: true, added: created.length, questions: created },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/exams/[slug]/questions error:", err);
    return NextResponse.json(
      { error: "Failed to add questions" },
      { status: 500 }
    );
  }
}
