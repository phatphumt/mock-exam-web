import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getExamBySlug } from "@/lib/exam-service";
import { ExamRunner } from "@/components/ExamRunner";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const exam = await getExamBySlug(slug);
  if (!exam) return { title: "Exam Not Found" };
  return {
    title: `${exam.title} | Mock Exam Archive`,
    description: exam.subtitle || exam.formatSummary || exam.subject,
  };
}

export default async function ExamPage({ params }: PageProps) {
  const { slug } = await params;
  const exam = await getExamBySlug(slug);
  if (!exam) notFound();
  return <ExamRunner exam={exam} />;
}
