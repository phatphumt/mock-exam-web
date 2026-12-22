import { NextResponse } from "next/server";
import { z } from "zod";
import { clearTries, getVisitor, takeTry } from "@/lib/pin-attempts";
import { readJson } from "@/lib/read-json";
import {
  createManageToken,
  getSitePin,
  getUnlockToken,
  MANAGE_COOKIE,
  MANAGE_SECONDS,
  PIN_LENGTH,
  secretsMatch,
  UNLOCK_COOKIE,
} from "@/lib/site-lock";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

const REMEMBER_SECONDS = 60 * 60 * 24 * 180;
const bodySchema = z.object({
  pin: z.string().regex(new RegExp(`^\\d{${PIN_LENGTH}}$`)),
  /** Opens the Manage window as well as the site */
  manage: z.boolean().optional(),
});

export async function POST(request: Request) {
  const parsed = bodySchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return NextResponse.json({ error: `Send a ${PIN_LENGTH}-digit pin` }, { status: 400 });
  }

  if (!getSitePin()) {
    return NextResponse.json({ error: "SITE_PIN is not set" }, { status: 503 });
  }

  try {
    const visitor = getVisitor(request);
    const { allowed, triesLeft, retryAfterSeconds } = await takeTry(visitor);
    if (!allowed) {
      return NextResponse.json(
        { error: "Too many wrong tries", retryAfterSeconds },
        { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } }
      );
    }
    if (!(await secretsMatch(parsed.data.pin, getSitePin()))) {
      return NextResponse.json(
        { error: "Wrong PIN", triesLeft, retryAfterSeconds },
        { status: 401 }
      );
    }
    await clearTries(visitor);
  } catch (err) {
    console.error("POST /api/unlock error:", err);
    return NextResponse.json({ error: "Failed to check the PIN" }, { status: 500 });
  }

  const response = NextResponse.json({ ok: true });
  const secure = new URL(request.url).protocol === "https:";
  response.cookies.set(UNLOCK_COOKIE, await getUnlockToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure,
    maxAge: REMEMBER_SECONDS,
    path: "/",
  });
  if (parsed.data.manage) {
    response.cookies.set(MANAGE_COOKIE, await createManageToken(), {
      httpOnly: true,
      sameSite: "strict",
      secure,
      maxAge: MANAGE_SECONDS,
      path: "/api/exams",
    });
  }
  return response;
}
