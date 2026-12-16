import { NextResponse } from "next/server";
import { requireApiKey } from "@/lib/auth";
import { archiveExpiredExams } from "@/lib/exam-service";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

export async function GET(request: Request) {
  // Allow Vercel Cron header or API key
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get("authorization")?.trim();
  const isVercelCron =
    request.headers.get("x-vercel-cron") === "1" ||
    (cronSecret && authHeader === `Bearer ${cronSecret}`);

  if (!isVercelCron) {
    const authError = requireApiKey(request);
    if (authError) return authError;
  }

  try {
    const archived = await archiveExpiredExams();
    return NextResponse.json({ ok: true, archivedCount: archived.length, archived });
  } catch (err) {
    console.error("GET /api/exams/archive-expired error:", err);
    return NextResponse.json(
      { error: "Failed to archive expired exams" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const authError = requireApiKey(request);
  if (authError) return authError;

  try {
    const archived = await archiveExpiredExams();
    return NextResponse.json({ ok: true, archivedCount: archived.length, archived });
  } catch (err) {
    console.error("POST /api/exams/archive-expired error:", err);
    return NextResponse.json(
      { error: "Failed to archive expired exams" },
      { status: 500 }
    );
  }
}
