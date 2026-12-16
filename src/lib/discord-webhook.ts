import type { ExamDetail, ExamSummary } from "./types";

export type DiscordExamEvent =
  | "created"
  | "updated"
  | "pdfs_updated"
  | "questions_added";

export interface PdfAttachmentInput {
  filename: string;
  buffer: Buffer;
}

export interface NotifyExamUpdateOptions {
  exam: ExamSummary | ExamDetail;
  event: DiscordExamEvent;
  note?: string;
  attachments?: {
    examPdf?: PdfAttachmentInput | null;
    solutionsPdf?: PdfAttachmentInput | null;
  };
}

const MAX_COMBINED_ATTACHMENT_BYTES = 8 * 1024 * 1024; // Safe under Discord's 10 MB webhook limit
const DEFAULT_SITE_URL = "https://phatphummock888.vercel.app";

function getSiteUrl(): string {
  const configured =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.SITE_URL?.trim() ||
    DEFAULT_SITE_URL;
  return configured.replace(/\/+$/, "");
}

function toAbsoluteUrl(url: string | undefined, siteUrl: string): string {
  if (!url) return "";
  if (/^https?:\/\//i.test(url)) return url;
  return `${siteUrl}${url.startsWith("/") ? "" : "/"}${url}`;
}

export function shouldNotifyFromRequest(request: Request): boolean {
  try {
    const { searchParams } = new URL(request.url);
    const notify = searchParams.get("notify");
    if (notify === "false" || notify === "0") {
      return false;
    }
  } catch {
    // Ignore malformed URLs and default to notifying
  }
  return true;
}

export async function notifyDiscordExamUpdate(
  options: NotifyExamUpdateOptions
): Promise<void> {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL?.trim();
  if (!webhookUrl) {
    console.warn("[discord-webhook] DISCORD_WEBHOOK_URL is not set; skipping notification.");
    return;
  }

  const { exam, event, note, attachments } = options;
  const siteUrl = getSiteUrl();
  const liveUrl = `${siteUrl}/exams/${exam.slug}`;
  const archiveUrl = `${siteUrl}/`;

  const isCreated = event === "created";
  const prefix = isCreated ? "New Exam" : "Exam Updated";
  const color = isCreated ? 0x10b981 : 0x2563eb;

  const descriptionParts: string[] = [];
  if (exam.formatSummary || exam.summary) {
    descriptionParts.push(exam.formatSummary || exam.summary);
  }
  if (note) {
    descriptionParts.push(note);
  }

  const filesToAttach: PdfAttachmentInput[] = [];
  if (attachments?.examPdf) filesToAttach.push(attachments.examPdf);
  if (attachments?.solutionsPdf) filesToAttach.push(attachments.solutionsPdf);

  const totalAttachmentBytes = filesToAttach.reduce(
    (sum, item) => sum + item.buffer.byteLength,
    0
  );
  const canAttachPdfs =
    filesToAttach.length > 0 && totalAttachmentBytes <= MAX_COMBINED_ATTACHMENT_BYTES;

  const linkParts = [
    `[Interactive Exam](${liveUrl})`,
    `[All Exams](${archiveUrl})`,
  ];

  const examPdfLink = toAbsoluteUrl(exam.examPdfUrl, siteUrl);
  const solutionsPdfLink = toAbsoluteUrl(exam.solutionsPdfUrl, siteUrl);

  if (examPdfLink) {
    linkParts.push(`[Exam PDF](${examPdfLink})`);
  }
  if (solutionsPdfLink) {
    linkParts.push(`[Solutions PDF](${solutionsPdfLink})`);
  }

  const fields: Array<{ name: string; value: string; inline?: boolean }> = [
    { name: "Subject", value: exam.subject || "General", inline: true },
  ];
  if (exam.level) {
    fields.push({ name: "Level", value: exam.level, inline: true });
  }
  if (exam.totalPoints > 0) {
    fields.push({ name: "Total Points", value: `${exam.totalPoints} pts`, inline: true });
  }
  fields.push({
    name: "Expires",
    value: exam.expiresAt ? exam.expiresAt : "No expiry",
    inline: true,
  });
  fields.push({
    name: "Links",
    value: linkParts.join(" · "),
    inline: false,
  });

  if (filesToAttach.length > 0 && !canAttachPdfs) {
    fields.push({
      name: "PDFs",
      value: "Attached PDFs exceeded Discord's upload limit; use the PDF links above.",
      inline: false,
    });
  }

  const payload = {
    embeds: [
      {
        title: `${prefix}: ${exam.title}`,
        url: liveUrl,
        description: descriptionParts.join("\n") || undefined,
        color,
        fields,
        footer: {
          text:
            event === "pdfs_updated"
              ? "PDFs updated"
              : event === "questions_added"
                ? "Questions updated"
                : isCreated
                  ? "Published to Mock Exam Archive"
                  : "Updated on Mock Exam Archive",
        },
        timestamp: new Date().toISOString(),
      },
    ],
  };

  try {
    let response: Response;

    if (canAttachPdfs) {
      const form = new FormData();
      form.append("payload_json", JSON.stringify(payload));
      filesToAttach.forEach((file, index) => {
        const bytes = new Uint8Array(file.buffer);
        form.append(
          `files[${index}]`,
          new Blob([bytes], { type: "application/pdf" }),
          file.filename
        );
      });
      response = await fetch(webhookUrl, {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout(15000),
      });
    } else {
      response = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15000),
      });
    }

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      console.error(
        `[discord-webhook] Failed (${response.status}): ${errText.slice(0, 300)}`
      );
    }
  } catch (err) {
    console.error("[discord-webhook] Error sending notification:", err);
  }
}
