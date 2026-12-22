const DAY_MS = 24 * 60 * 60 * 1000;
const BANGKOK_OFFSET_MS = 7 * 60 * 60 * 1000;

/** Calendar days until expiry in Thai time. Date-only values last through the end of that day. */
export function daysUntilExpiry(
  expiresAt: string | null | undefined,
  now: number
): number | null {
  const raw = expiresAt?.trim();
  if (!raw) return null;
  const ts = Date.parse(
    /^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T23:59:59+07:00` : raw
  );
  if (Number.isNaN(ts)) return null;
  const toDay = (t: number) => Math.floor((t + BANGKOK_OFFSET_MS) / DAY_MS);
  return toDay(ts) - toDay(now);
}
