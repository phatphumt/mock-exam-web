/** One 6-digit PIN for the whole site, from SITE_PIN. Without it the site is open. */
export const UNLOCK_COOKIE = "unlocked";
/** Lets the browser use the Manage window for a while; the unlock cookie alone does not */
export const MANAGE_COOKIE = "manage";
export const MANAGE_SECONDS = 30 * 60;
export const PIN_LENGTH = 6;

export function getSitePin(): string {
  return process.env.SITE_PIN?.trim() ?? "";
}

async function sign(message: string): Promise<string> {
  // Both secrets go in, so a leaked cookie can't be used to guess the PIN,
  // and changing the PIN locks everyone out again
  const secret = `${getSitePin()}\n${process.env.EXAM_API_KEY ?? ""}`;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const mac = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return Array.from(new Uint8Array(mac), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** The cookie value that proves the PIN was entered */
export function getUnlockToken(): Promise<string> {
  return sign("unlock:v1");
}

/** A signed expiry time, so an old cookie stops working even if the browser keeps it */
export async function createManageToken(): Promise<string> {
  const expires = Date.now() + MANAGE_SECONDS * 1000;
  return `${expires}.${await sign(`manage:v1:${expires}`)}`;
}

export async function isManageToken(token: string): Promise<boolean> {
  if (!getSitePin()) return false;
  const [expires, signature] = token.split(".");
  if (!signature || !(Number(expires) > Date.now())) return false;
  return secretsMatch(signature, await sign(`manage:v1:${expires}`));
}

/** Compares signatures, so the time taken says nothing about the secret */
export async function secretsMatch(given: string, expected: string): Promise<boolean> {
  if (!given || !expected) return false;
  const [a, b] = await Promise.all([sign(`compare:${given}`), sign(`compare:${expected}`)]);
  return a === b;
}
