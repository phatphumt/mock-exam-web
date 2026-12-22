"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "./ThemeToggle";

const ENDPOINTS = [
  {
    method: "GET",
    path: "/api/exams",
    description: "List exams with optional ?subject= and ?q= filters",
  },
  {
    method: "POST",
    path: "/api/exams",
    description: "Create or upsert a full exam and its questions",
  },
  {
    method: "GET",
    path: "/api/exams/:slug",
    description: "Fetch full exam metadata, diagrams, and questions",
  },
  {
    method: "PATCH",
    path: "/api/exams/:slug",
    description: "Update exam metadata, diagrams, PDF URLs, or public sharing",
  },
  {
    method: "DELETE",
    path: "/api/exams/:slug",
    description: "Delete an exam and all of its questions",
  },
  {
    method: "POST",
    path: "/api/exams/:slug/questions",
    description: "Add one question object or a batch array of questions",
  },
  {
    method: "PATCH",
    path: "/api/exams/:slug/questions/:id",
    description: "Edit a single question, answer key, or solution",
  },
  {
    method: "DELETE",
    path: "/api/exams/:slug/questions/:id",
    description: "Remove a single question from an exam",
  },
  {
    method: "POST",
    path: "/api/exams/:slug/pdfs",
    description: "Upload exam.pdf and solutions.pdf via multipart form data",
  },
  {
    method: "POST",
    path: "/api/exams/:slug/archive",
    description: "Archive an exam now and delete its PDFs",
  },
  {
    method: "POST",
    path: "/api/exams/archive-expired",
    description: "Sweep and archive all exams whose expiresAt date has passed",
  },
];

function CodeSnippet({ title, code }: { title: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <section className="mb-10">
      <div className="mb-2 flex items-center justify-between gap-4">
        <h2 className="text-lg font-bold">{title}</h2>
        <Button type="button" variant="outline" size="sm" onClick={handleCopy}>
          <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
        </Button>
      </div>
      <pre tabIndex={0} className="overflow-x-auto rounded-lg bg-muted p-4 font-mono text-sm leading-relaxed">
        <code>{code}</code>
      </pre>
    </section>
  );
}

export function ApiDocsView() {
  const [origin, setOrigin] = useState("https://your-domain.vercel.app");

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.origin) {
      setOrigin(window.location.origin);
    }
  }, []);

  const addQuestionExample = `curl -X POST ${origin}/api/exams/matrix-systems/questions \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: YOUR_EXAM_API_KEY" \\
  -d '{
    "stem": "Find the determinant of $A = \\\\begin{pmatrix} 2 & 1 \\\\\\\\ 3 & 4 \\\\end{pmatrix}$.",
    "choices": ["3", "5", "8", "11", "14"],
    "labels": ["A", "B", "C", "D", "E"],
    "answer": "B",
    "pts": 3,
    "solutionHtml": "$\\\\det(A) = 2(4) - 1(3) = 5$."
  }'`;

  const createExamExample = `curl -X POST ${origin}/api/exams \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer YOUR_EXAM_API_KEY" \\
  -d '{
    "slug": "calculus-limits-quiz",
    "title": "Calculus Limits Quick Drill",
    "subject": "Mathematics",
    "level": "High School",
    "lang": "en",
    "mode": "mcq",
    "totalPoints": 20,
    "pointsEach": 10,
    "questions": [
      {
        "stem": "Evaluate $\\\\lim_{x \\\\to 2} (x^2 + 3x)$.",
        "choices": ["6", "8", "10", "12"],
        "labels": ["A", "B", "C", "D"],
        "answer": "C",
        "solutionHtml": "Direct substitution gives $2^2 + 3(2) = 10$."
      }
    ]
  }'`;

  const uploadPdfExample = `curl -X POST ${origin}/api/exams/calculus-limits-quiz/pdfs \\
  -H "x-api-key: YOUR_EXAM_API_KEY" \\
  -F "exam=@exam.pdf" \\
  -F "solutions=@solutions.pdf"`;

  const setExpiryExample = `# After this date the exam is archived and its PDFs are deleted
curl -X PATCH ${origin}/api/exams/matrix-systems \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: YOUR_EXAM_API_KEY" \\
  -d '{ "expiresAt": "2026-12-31" }'

# Or archive now (PDFs are deleted; the web version stays)
curl -X POST ${origin}/api/exams/matrix-systems/archive \\
  -H "x-api-key: YOUR_EXAM_API_KEY"`;

  return (
    <main id="main-content" lang="en" className="mx-auto max-w-[900px] px-4 pb-24 pt-4 sm:px-8 sm:pt-6">
      <div className="-mx-2.5 mb-8 flex items-center justify-between">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/" aria-label="All exams" title="All exams">
            <ArrowLeft aria-hidden="true" />
          </Link>
        </Button>
        <ThemeToggle isEn />
      </div>

      <header className="mb-10">
        <h1 className="display text-5xl sm:text-6xl">Exam API</h1>
        <p className="mt-4 max-w-[65ch]">
          Anyone can read with GET. To write, send your key as{" "}
          <code className="font-mono text-sm">x-api-key</code> or{" "}
          <code className="font-mono text-sm">Authorization: Bearer</code>.
        </p>
      </header>

      <ul className="mb-14 divide-y divide-border border-t-2 border-foreground">
        {ENDPOINTS.map((ep) => (
          <li
            key={`${ep.method}-${ep.path}`}
            className="grid gap-x-4 py-3 sm:grid-cols-[64px_minmax(0,1fr)_minmax(0,1fr)]"
          >
            <span className="font-bold">{ep.method}</span>
            <code className="break-words font-mono text-sm leading-7">{ep.path}</code>
            <span className="text-muted-foreground">{ep.description}</span>
          </li>
        ))}
      </ul>

      <CodeSnippet title="Add a question to an exam" code={addQuestionExample} />
      <CodeSnippet title="Create or replace an exam" code={createExamExample} />
      <p className="-mt-6 mb-10 max-w-[65ch] text-muted-foreground">
        The reply includes <code className="font-mono text-sm">warnings</code>: answers that match
        no choice, missing diagrams, repeated numbers and LaTeX that can&apos;t be drawn. The exam
        is still saved. Sending an exam again keeps its PDFs.
      </p>
      <CodeSnippet title="Upload the exam and solutions PDFs" code={uploadPdfExample} />
      <CodeSnippet title="Set an expiry date, or archive now" code={setExpiryExample} />
    </main>
  );
}
