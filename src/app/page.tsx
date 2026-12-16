import { listExams } from "@/lib/exam-service";
import { ExamCatalog } from "@/components/ExamCatalog";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const exams = await listExams();
  return <ExamCatalog initialExams={exams} />;
}
