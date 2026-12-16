import { NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import { put } from "@vercel/blob";
import { requireApiKey } from "@/lib/auth";
import { getExamBySlug, updateExamMeta } from "@/lib/exam-service";
import { revalidateExamCaches } from "@/lib/revalidate";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

type RouteContext = { params: Promise<{ slug: string }> };

async function savePdfFile(
  slug: string,
  kind: "exam" | "solutions",
  file: File
): Promise<string> {
  const filename = `${kind}.pdf`;
  const blobToken = process.env.BLOB_READ_WRITE_TOKEN?.trim();

  if (blobToken) {
    const blob = await put(`pdfs/${slug}/${filename}`, file, {
      access: "public",
      addRandomSuffix: true,
      contentType: "application/pdf",
      token: blobToken,
    });
    return blob.url;
  }

  const destDir = path.join(process.cwd(), "public", "pdfs", slug);
  await fs.mkdir(destDir, { recursive: true });
  const arrayBuffer = await file.arrayBuffer();
  await fs.writeFile(path.join(destDir, filename), Buffer.from(arrayBuffer));
  return `/pdfs/${slug}/${filename}`;
}

export async function POST(request: Request, context: RouteContext) {
  const authError = requireApiKey(request);
  if (authError) return authError;

  try {
    const { slug } = await context.params;
    const exam = await getExamBySlug(slug);
    if (!exam) {
      return NextResponse.json({ error: "Exam not found" }, { status: 404 });
    }
    if (exam.isArchived) {
      return NextResponse.json(
        { error: "Cannot upload PDFs to an archived exam (archived exams are live-web only)" },
        { status: 409 }
      );
    }

    const formData = await request.formData();
    const examPdf = formData.get("exam");
    const solutionsPdf = formData.get("solutions");

    const updates: { examPdfUrl?: string; solutionsPdfUrl?: string } = {};

    if (examPdf instanceof File && examPdf.size > 0) {
      updates.examPdfUrl = await savePdfFile(slug, "exam", examPdf);
    }
    if (solutionsPdf instanceof File && solutionsPdf.size > 0) {
      updates.solutionsPdfUrl = await savePdfFile(slug, "solutions", solutionsPdf);
    }

    if (!updates.examPdfUrl && !updates.solutionsPdfUrl) {
      return NextResponse.json(
        { error: "Provide at least one PDF file field named 'exam' or 'solutions'" },
        { status: 400 }
      );
    }

    const updated = await updateExamMeta(slug, updates);
    revalidateExamCaches(slug);
    return NextResponse.json({
      ok: true,
      examPdfUrl: updated?.examPdfUrl,
      solutionsPdfUrl: updated?.solutionsPdfUrl,
    });
  } catch (err) {
    console.error("POST /api/exams/[slug]/pdfs error:", err);
    return NextResponse.json(
      { error: "Failed to upload PDF" },
      { status: 500 }
    );
  }
}
