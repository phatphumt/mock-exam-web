"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Copy } from "lucide-react";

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
    description: "Update exam metadata, diagrams, or PDF URLs",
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
    description: "Archive an exam immediately and permanently delete its PDFs (live web only)",
  },
  {
    method: "POST",
    path: "/api/exams/archive-expired",
    description: "Sweep and archive all exams whose expiresAt date has passed",
  },
];

function CodeSnippet({
  title,
  code,
}: {
  title: string;
  code: string;
}) {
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
    <div className="overflow-hidden rounded-xl border border-[var(--hairline)] bg-[var(--paper)]">
      <div className="flex h-10 items-center justify-between border-b border-[var(--hairline)] bg-[var(--surface-subtle)] px-4">
        <span className="text-xs font-medium text-[var(--ink)]">{title}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--paper)] px-2.5 text-xs font-medium text-[var(--secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--ink)]"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-[var(--ok)]" strokeWidth={1.5} />
          ) : (
            <Copy className="h-3.5 w-3.5 text-[var(--muted)]" strokeWidth={1.5} />
          )}
          <span>{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <pre className="font-mono-tabular m-0 overflow-x-auto bg-[var(--paper)] p-4 text-xs leading-relaxed text-[var(--ink)]">
        <code>{code}</code>
      </pre>
    </div>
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

  const setExpiryExample = `# Set an expire date (auto-archives & permanently deletes PDFs after this date)
curl -X PATCH ${origin}/api/exams/matrix-systems \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: YOUR_EXAM_API_KEY" \\
  -d '{ "expiresAt": "2026-12-31" }'

# Or archive immediately (permanently deletes PDFs, keeps live web exam)
curl -X POST ${origin}/api/exams/matrix-systems/archive \\
  -H "x-api-key: YOUR_EXAM_API_KEY"`;

  return (
    <main className="lang-en mx-auto max-w-[800px] px-4 py-8 pb-16 sm:px-6 sm:py-12">
      <div className="mb-6">
        <Link
          href="/"
          className="inline-flex h-8 items-center gap-2 rounded-md px-2 text-sm text-[var(--secondary)] no-underline transition-colors duration-150 hover:bg-[var(--surface)] hover:text-[var(--ink)]"
        >
          <ArrowLeft className="h-4 w-4 text-[var(--muted)]" strokeWidth={1.5} />
          <span>Back to archive</span>
        </Link>
      </div>

      <header className="mb-6">
        <h1 className="m-0 text-2xl font-medium leading-tight tracking-[-0.015em] text-[var(--ink)]">
          Exam API reference
        </h1>
        <p className="mt-2 text-sm text-[var(--secondary)]">
          All GET endpoints are public. Write endpoints (POST, PATCH, DELETE)
          require{" "}
          <code className="font-mono-tabular rounded bg-[var(--surface)] px-1.5 py-0.5 text-xs text-[var(--ink)]">
            x-api-key
          </code>{" "}
          or{" "}
          <code className="font-mono-tabular rounded bg-[var(--surface)] px-1.5 py-0.5 text-xs text-[var(--ink)]">
            Authorization: Bearer &lt;EXAM_API_KEY&gt;
          </code>
          .
        </p>
      </header>

      {/* Endpoint Table */}
      <section className="mb-8 overflow-hidden rounded-2xl border border-[var(--hairline)] bg-[var(--paper)] shadow-[var(--shadow-sm)]">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--hairline)] bg-[var(--surface-subtle)] text-xs font-medium text-[var(--muted)]">
                <th className="px-5 py-3">Method</th>
                <th className="px-4 py-3">Endpoint</th>
                <th className="px-5 py-3">Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--hairline)]">
              {ENDPOINTS.map((ep) => (
                <tr
                  key={`${ep.method}-${ep.path}`}
                  className="transition-colors duration-150 hover:bg-[var(--surface-subtle)]"
                >
                  <td className="px-5 py-3 align-top">
                    <span
                      className={`font-mono-tabular inline-block w-16 text-xs font-medium ${
                        ep.method === "GET"
                          ? "text-[var(--secondary)]"
                          : ep.method === "DELETE"
                            ? "text-[var(--err)]"
                            : "text-[var(--accent)]"
                      }`}
                    >
                      {ep.method}
                    </span>
                  </td>
                  <td className="font-mono-tabular whitespace-nowrap px-4 py-3 align-top text-xs text-[var(--ink)]">
                    {ep.path}
                  </td>
                  <td className="px-5 py-3 align-top text-sm text-[var(--secondary)]">
                    {ep.description}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Examples */}
      <section className="space-y-4">
        <CodeSnippet
          title="Add a question to an existing exam"
          code={addQuestionExample}
        />
        <CodeSnippet
          title="Create or upsert a full exam"
          code={createExamExample}
        />
        <CodeSnippet
          title="Upload exam and solutions PDFs"
          code={uploadPdfExample}
        />
        <CodeSnippet
          title="Set expire date or archive exam (permanently deletes PDFs)"
          code={setExpiryExample}
        />
      </section>
    </main>
  );
}
