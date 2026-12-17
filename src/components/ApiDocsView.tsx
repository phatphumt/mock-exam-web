"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Copy } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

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

function getMethodBadgeClass(method: string): string {
  if (method === "GET") {
    return "border-border bg-muted text-muted-foreground";
  }
  if (method === "DELETE") {
    return "border-[var(--err-border)] bg-[var(--err-bg)] text-[var(--err)]";
  }
  return "border-primary/25 bg-accent text-primary";
}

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
    <Card className="gap-0 overflow-hidden py-0">
      <div className="flex h-10 items-center justify-between border-b border-border bg-muted/40 px-4 py-2">
        <span className="text-xs font-medium text-foreground">{title}</span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleCopy}
          className="h-7 gap-1.5 bg-card text-xs text-muted-foreground hover:text-foreground"
        >
          {copied ? (
            <Check
              className="h-3.5 w-3.5 text-[var(--ok)]"
              strokeWidth={1.5}
              aria-hidden="true"
            />
          ) : (
            <Copy
              className="h-3.5 w-3.5 text-muted-foreground"
              strokeWidth={1.5}
              aria-hidden="true"
            />
          )}
          <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
        </Button>
      </div>
      <pre className="font-mono-tabular m-0 overflow-x-auto bg-card p-4 text-xs leading-relaxed text-foreground">
        <code>{code}</code>
      </pre>
    </Card>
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
    <main
      id="main-content"
      className="lang-en mx-auto max-w-[820px] px-4 py-8 pb-20 sm:px-6 sm:py-12"
    >
      <div className="mb-6">
        <Button
          variant="ghost"
          size="sm"
          asChild
          className="group h-8 gap-1.5 px-2 text-muted-foreground hover:text-foreground"
        >
          <Link href="/">
            <ArrowLeft
              className="h-4 w-4 transition-transform duration-150 group-hover:-translate-x-0.5"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span>Back to archive</span>
          </Link>
        </Button>
      </div>

      <header className="mb-6 border-b border-border pb-5">
        <p className="font-mono-tabular mb-1 text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
          Developer Reference
        </p>
        <h1 className="m-0 text-2xl font-semibold leading-tight tracking-[-0.02em] text-foreground sm:text-[1.75rem]">
          Exam API reference
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          All GET endpoints are public. Write endpoints (POST, PATCH, DELETE)
          require{" "}
          <code className="font-mono-tabular rounded border border-border bg-muted px-1.5 py-0.5 text-xs text-foreground">
            x-api-key
          </code>{" "}
          or{" "}
          <code className="font-mono-tabular whitespace-nowrap rounded border border-border bg-muted px-1.5 py-0.5 text-xs text-foreground">
            Authorization: Bearer &lt;EXAM_API_KEY&gt;
          </code>
          .
        </p>
      </header>

      {/* Endpoint Table */}
      <Card className="mb-8 gap-0 overflow-hidden py-0">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="px-5 py-3 text-xs text-muted-foreground">
                Method
              </TableHead>
              <TableHead className="px-4 py-3 text-xs text-muted-foreground">
                Endpoint
              </TableHead>
              <TableHead className="px-5 py-3 text-xs text-muted-foreground">
                Description
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {ENDPOINTS.map((ep) => (
              <TableRow key={`${ep.method}-${ep.path}`}>
                <TableCell className="px-5 py-3 align-top">
                  <Badge
                    variant="outline"
                    className={`font-mono-tabular w-16 justify-center rounded-md text-[11px] font-medium ${getMethodBadgeClass(ep.method)}`}
                  >
                    {ep.method}
                  </Badge>
                </TableCell>
                <TableCell className="font-mono-tabular px-4 py-3 align-top text-xs text-foreground">
                  {ep.path}
                </TableCell>
                <TableCell className="whitespace-normal px-5 py-3 align-top text-sm text-muted-foreground">
                  {ep.description}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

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
