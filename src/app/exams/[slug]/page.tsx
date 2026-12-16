import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getExamBySlug, listExams } from "@/lib/exam-service";
import { ExamRunner } from "@/components/ExamRunner";

export const revalidate = 3600;
export const preferredRegion = "sin1";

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
  const exam = await getExamBySlug(slug);
  if (!exam) return { title: "Exam Not Found" };
  return {
    title: `${exam.title} | phatphummock888`,
    description: exam.subtitle || exam.formatSummary || exam.subject,
  };
}

export default async function ExamPage({ params }: PageProps) {
  const { slug } = await params;
  const exam = await getExamBySlug(slug);
  if (!exam) notFound();
  return <ExamRunner exam={exam} />;
}
