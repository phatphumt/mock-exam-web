import { NextResponse, type NextRequest } from "next/server";

export const config = {
  matcher: ["/pdfs/:slug/:file*"],
};

export async function middleware(request: NextRequest) {
  const parts = request.nextUrl.pathname.split("/").filter(Boolean);
  if (parts.length < 3 || parts[0] !== "pdfs") {
    return NextResponse.next();
  }

  const slug = parts[1];
  try {
    const checkUrl = new URL(`/api/exams/${encodeURIComponent(slug)}?metaOnly=1`, request.url);
    const res = await fetch(checkUrl, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      const exam = data?.exam;
      if (exam?.isArchived || (!exam?.examPdfUrl && !exam?.solutionsPdfUrl)) {
        return new NextResponse(
          "This exam has been archived. PDF files were permanently deleted; only the live web version remains available.",
          {
            status: 410,
            headers: { "Content-Type": "text/plain; charset=utf-8" },
          }
        );
      }
    }
  } catch {
    // Allow fallback if internal check fails
  }

  return NextResponse.next();
}
