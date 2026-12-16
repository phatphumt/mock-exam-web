import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export function extractApiKey(request: Request): string {
  const direct = request.headers.get("x-api-key")?.trim();
  if (direct) return direct;
  const auth = request.headers.get("authorization")?.trim();
  if (auth && auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  return "";
}

export function requireApiKey(request: Request): NextResponse | null {
  const configured = process.env.EXAM_API_KEY?.trim();
  if (!configured) {
    return NextResponse.json(
      { error: "Server misconfigured: EXAM_API_KEY is not set" },
      { status: 500 }
    );
  }
  const provided = extractApiKey(request);
  if (!provided || !safeCompare(provided, configured)) {
    return NextResponse.json(
      { error: "Unauthorized: provide a valid x-api-key or Authorization: Bearer token" },
      { status: 401 }
    );
  }
  return null;
}
