import { after, NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import { put } from "@vercel/blob";
import { requireApiKey } from "@/lib/auth";
import {
  notifyDiscordExamUpdate,
  shouldNotifyFromRequest,
  type DiscordExamEvent,
  type PdfAttachmentInput,
} from "@/lib/discord-webhook";
import { getExamBySlug, updateExamMeta } from "@/lib/exam-service";
import { revalidateExamCaches } from "@/lib/revalidate";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

type RouteContext = { params: Promise<{ slug: string }> };

/** PDFs start with "%PDF-", though the spec allows a little junk before it */
async function isPdf(file: File): Promise<boolean> {
  return (await file.slice(0, 1024).text()).includes("%PDF-");
}

async function savePdfFile(
  slug: string,
  kind: "exam" | "solutions",
  buffer: Buffer
): Promise<string> {
  const filename = `${kind}.pdf`;
  const blobToken = process.env.BLOB_READ_WRITE_TOKEN?.trim();

  if (blobToken) {
    const blob = await put(`pdfs/${slug}/${filename}`, buffer, {
      access: "public",
      addRandomSuffix: true,
      contentType: "application/pdf",
      token: blobToken,
    });
    return blob.url;
  }

  const destDir = path.join(process.cwd(), "public", "pdfs", slug);
  await fs.mkdir(destDir, { recursive: true });
  await fs.writeFile(path.join(destDir, filename), buffer);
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

    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json(
        { error: "Send the PDFs as multipart/form-data" },
        { status: 400 }
      );
    }
    const examPdf = formData.get("exam");
    const solutionsPdf = formData.get("solutions");

    for (const file of [examPdf, solutionsPdf]) {
      if (file instanceof File && file.size > 0 && !(await isPdf(file))) {
        return NextResponse.json({ error: `"${file.name}" is not a PDF` }, { status: 400 });
      }
    }

    const updates: { examPdfUrl?: string; solutionsPdfUrl?: string } = {};
    let examPdfAttachment: PdfAttachmentInput | null = null;
    let solutionsPdfAttachment: PdfAttachmentInput | null = null;

    if (examPdf instanceof File && examPdf.size > 0) {
      const buffer = Buffer.from(await examPdf.arrayBuffer());
      updates.examPdfUrl = await savePdfFile(slug, "exam", buffer);
      examPdfAttachment = {
        filename: examPdf.name || `${slug}_mock_exam.pdf`,
        buffer,
      };
    }
    if (solutionsPdf instanceof File && solutionsPdf.size > 0) {
      const buffer = Buffer.from(await solutionsPdf.arrayBuffer());
      updates.solutionsPdfUrl = await savePdfFile(slug, "solutions", buffer);
      solutionsPdfAttachment = {
        filename: solutionsPdf.name || `${slug}_mock_exam_solutions.pdf`,
        buffer,
      };
    }

    if (!updates.examPdfUrl && !updates.solutionsPdfUrl) {
      return NextResponse.json(
        { error: "Provide at least one PDF file field named 'exam' or 'solutions'" },
        { status: 400 }
      );
    }

    const updated = await updateExamMeta(slug, updates);
    revalidateExamCaches(slug);

    if (shouldNotifyFromRequest(request) && updated && !updated.isArchived) {
      const { searchParams } = new URL(request.url);
      const rawEvent = searchParams.get("event");
      const event: DiscordExamEvent =
        rawEvent === "created" || rawEvent === "updated"
          ? rawEvent
          : "pdfs_updated";

      after(() =>
        notifyDiscordExamUpdate({
          exam: updated,
          event,
          attachments: {
            examPdf: examPdfAttachment,
            solutionsPdf: solutionsPdfAttachment,
          },
        })
      );
    }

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
