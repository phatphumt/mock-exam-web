import { cache } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import "katex/dist/katex.min.css";
import { getExamBySlug, listExams } from "@/lib/exam-service";
import { prerenderExamMath } from "@/lib/render-katex";
import { ExamRunner } from "@/components/ExamRunner";

export const revalidate = 3600;
export const preferredRegion = "sin1";

const getCachedExam = cache((slug: string) => getExamBySlug(slug));

export async function generateStaticParams() {
  try {
    const exams = await listExams();
    return exams.map((e) => ({ slug: e.slug }));
  } catch {
    return [];
  }
}

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const exam = await getCachedExam(slug);
  if (!exam) return { title: "Exam Not Found" };
  return {
    title: `${exam.title} | phatphummock888`,
    description: exam.subtitle || exam.formatSummary || exam.subject,
  };
}

export default async function ExamPage({ params }: PageProps) {
  const { slug } = await params;
  const exam = await getCachedExam(slug);
  if (!exam) notFound();
  const renderedExam = prerenderExamMath(exam);
  return <ExamRunner exam={renderedExam} />;
}
