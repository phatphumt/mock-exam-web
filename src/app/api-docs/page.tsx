import type { Metadata } from "next";
import { ApiDocsView } from "@/components/ApiDocsView";

export const metadata: Metadata = {
  title: "Exam API Reference | Mock Exam Archive",
  description:
    "REST API endpoints and examples for adding exams, questions, and PDFs",
};

export default function ApiDocsPage() {
  return <ApiDocsView />;
}
