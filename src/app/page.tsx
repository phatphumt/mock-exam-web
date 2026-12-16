import { listExams } from "@/lib/exam-service";
import { ExamCatalog } from "@/components/ExamCatalog";

export const revalidate = 3600;
export const preferredRegion = "sin1";

export default async function HomePage() {
  const exams = await listExams();
  return <ExamCatalog initialExams={exams} />;
}
