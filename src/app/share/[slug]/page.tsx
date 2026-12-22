import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ShareButton } from "@/components/ShareButton";
import { SharePdfFrame } from "@/components/SharePdfFrame";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { getExamBySlug } from "@/lib/exam-service";

export const revalidate = 3600;
export const preferredRegion = "sin1";

type PageProps = { params: Promise<{ slug: string }> };

const getSharedExam = cache((slug: string) => getExamBySlug(slug));

/** Pages are made on first visit, then cached */
export function generateStaticParams() {
  return [];
}

/** Vercel Blob needs ?download=1, because browsers ignore `download` on other origins. */
function downloadUrl(url: string): string {
  return url.includes("blob.vercel-storage.com") ? `${url}?download=1` : url;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const exam = await getSharedExam((await params).slug);
  if (!exam) return { title: "ไม่พบหน้านี้ | phatphummock888" };
  const description = `${exam.subject} ${exam.questionCount} ข้อ ${exam.examPdfUrl ? "เปิด PDF หรือทำบนเว็บ" : "ทำบนเว็บได้เลย"}`;
  return {
    title: `${exam.title} | phatphummock888`,
    description,
    openGraph: { title: exam.title, description, siteName: "phatphummock888", type: "website" },
    twitter: { card: "summary_large_image", title: exam.title, description },
  };
}

export default async function SharePage({ params }: PageProps) {
  const { slug } = await params;
  const exam = await getSharedExam(slug);
  if (!exam) notFound();

  return (
    <main id="main-content" className="flex min-h-dvh flex-col md:h-dvh">
      <div className="flex items-center justify-between px-4 pt-3 sm:px-8">
        <Link href="/" className="font-bold underline-offset-4 hover:underline">
          phatphummock888
        </Link>
        <div className="-mr-2 flex items-center gap-1">
          <ShareButton slug={exam.slug} title={exam.title} />
          <ThemeToggle />
        </div>
      </div>

      <header className="flex flex-col gap-6 px-4 pb-6 pt-10 sm:px-8 md:flex-row md:items-end md:justify-between md:pt-5">
        <div className="min-w-0">
          <h1 className="display text-4xl">{exam.title}</h1>
          <p className="tnum mt-2 flex flex-wrap gap-x-5 text-muted-foreground">
            <span>{exam.subject}</span>
            {exam.level && <span>{exam.level}</span>}
            <span>{exam.questionCount} ข้อ</span>
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
          <Button asChild className="max-md:h-12">
            <Link href={`/exams/${exam.slug}`}>ทำบนเว็บ</Link>
          </Button>
          {exam.examPdfUrl && (
            <>
              {/* Phone browsers can't show a PDF inside a page, so it opens on its own there */}
              <Button variant="outline" asChild className="h-12 md:hidden">
                <a href={exam.examPdfUrl} target="_blank" rel="noopener noreferrer">
                  เปิด PDF
                </a>
              </Button>
              <Button variant="outline" asChild className="max-md:h-12">
                <a href={downloadUrl(exam.examPdfUrl)} download={`${exam.slug}.pdf`}>
                  ดาวน์โหลด PDF
                </a>
              </Button>
            </>
          )}
        </div>
      </header>

      {exam.examPdfUrl && (
        <SharePdfFrame
          src={`${exam.examPdfUrl}#navpanes=0&view=FitH`}
          title={`${exam.title} PDF`}
        />
      )}
    </main>
  );
}
