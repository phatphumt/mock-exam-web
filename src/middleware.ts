import { NextResponse, type NextRequest } from "next/server";
import { getSitePin, getUnlockToken, secretsMatch, UNLOCK_COOKIE } from "@/lib/site-lock";

export const config = {
  // Shared exams and the PIN check itself stay open
  matcher: ["/((?!_next/|share/|api/unlock$|favicon.ico$).*)"],
};

const PDF_PATH = /^\/pdfs\/([^/]+)\/(.+)$/;
const ARCHIVED_MESSAGE =
  "This exam has been archived. PDF files were permanently deleted; only the live web version remains available.";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const pdf = pathname.match(PDF_PATH);

  if (getSitePin()) {
    const unlocked = await secretsMatch(
      request.cookies.get(UNLOCK_COOKIE)?.value ?? "",
      await getUnlockToken()
    );
    // Share pages show the exam PDF, but solutions stay locked
    const isSharedPdf = pdf?.[2] === "exam.pdf";
    if (!unlocked && !isSharedPdf) {
      const blocked = await blockLocked(request);
      if (blocked) return blocked;
    }
    if (unlocked && pathname === "/unlock") {
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  return (pdf && (await blockArchivedPdf(request, pdf[1]))) || NextResponse.next();
}

/** The response for a visitor without the PIN, or null when the request may go on */
async function blockLocked(request: NextRequest): Promise<NextResponse | null> {
  const { pathname } = request.nextUrl;
  const noStore = { "Cache-Control": "no-store" };

  if (pathname.startsWith("/api/")) {
    // Writes and the scheduled archive check their own keys
    const isRead = request.method === "GET" || request.method === "HEAD";
    if (!isRead || pathname === "/api/exams/archive-expired") return null;
    const key =
      request.headers.get("x-api-key") ??
      request.headers.get("authorization")?.replace(/^bearer\s+/i, "") ??
      "";
    if (await secretsMatch(key.trim(), process.env.EXAM_API_KEY?.trim() ?? "")) return null;
    return NextResponse.json(
      { error: "Locked: enter the site PIN or send x-api-key" },
      { status: 401, headers: noStore }
    );
  }
  if (pathname.startsWith("/pdfs/")) {
    return NextResponse.redirect(new URL("/", request.url), { status: 307, headers: noStore });
  }
  return NextResponse.rewrite(new URL("/unlock", request.url), { headers: noStore });
}

async function blockArchivedPdf(request: NextRequest, slug: string): Promise<NextResponse | null> {
  try {
    const checkUrl = new URL(`/api/exams/${encodeURIComponent(slug)}?metaOnly=1`, request.url);
    // Archive status is CDN-cached by the meta endpoint (s-maxage=60), so this stays fast
    const res = await fetch(checkUrl, {
      headers: getSitePin() ? { cookie: `${UNLOCK_COOKIE}=${await getUnlockToken()}` } : {},
    });
    if (!res.ok) return null;
    const exam = (await res.json())?.exam;
    if (!exam?.isArchived && (exam?.examPdfUrl || exam?.solutionsPdfUrl)) return null;
    return new NextResponse(ARCHIVED_MESSAGE, {
      status: 410,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  } catch {
    // Allow fallback if internal check fails
    return null;
  }
}
