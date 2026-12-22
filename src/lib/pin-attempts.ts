import { createHash } from "node:crypto";
import { eq, lt, sql } from "drizzle-orm";
import { ensureDb } from "./db";
import { pinAttempts } from "./db/schema";

const MAX_TRIES = 5;
const WINDOW_MS = 15 * 60 * 1000;

/** A visitor is an IP address, stored only as a hash */
export function getVisitor(request: Request): string {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  return createHash("sha256").update(`${process.env.EXAM_API_KEY ?? ""}:${ip}`).digest("hex");
}

/**
 * Counts a try before the PIN is checked, in one statement, so sending many at once
 * can't get past the limit.
 */
export async function takeTry(
  visitor: string
): Promise<{ allowed: boolean; triesLeft: number; retryAfterSeconds: number }> {
  const db = await ensureDb();
  const now = Date.now();
  await db.delete(pinAttempts).where(lt(pinAttempts.resetsAt, now));
  const [row] = await db
    .insert(pinAttempts)
    .values({ visitor, tries: 1, resetsAt: now + WINDOW_MS })
    .onConflictDoUpdate({
      target: pinAttempts.visitor,
      set: { tries: sql`${pinAttempts.tries} + 1` },
    })
    .returning();
  return {
    allowed: row.tries <= MAX_TRIES,
    triesLeft: Math.max(0, MAX_TRIES - row.tries),
    retryAfterSeconds: Math.max(1, Math.ceil((row.resetsAt - now) / 1000)),
  };
}

export async function clearTries(visitor: string): Promise<void> {
  const db = await ensureDb();
  await db.delete(pinAttempts).where(eq(pinAttempts.visitor, visitor));
}
