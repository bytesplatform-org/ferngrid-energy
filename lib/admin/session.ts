/**
 * Demo admin session: one username/password pair, checked on the server, and an
 * HMAC-signed cookie that `proxy.ts` verifies on every /admin request.
 *
 * Credentials come from ADMIN_USERNAME / ADMIN_PASSWORD (demo defaults below) and
 * the cookie is signed with ADMIN_SESSION_SECRET. When Supabase is connected this
 * file is replaced by Supabase Auth; the cookie name and redirects stay the same.
 *
 * Uses Web Crypto only, so it runs anywhere proxy.ts can.
 */

export const SESSION_COOKIE = "fg_admin_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days, in seconds

export const LOGIN_PATH = "/admin-login";
export const ADMIN_HOME = "/admin";

export const DEMO_USERNAME = "admin";
export const DEMO_PASSWORD = "ferngrid-demo";

export function adminCredentials() {
  return {
    username: process.env.ADMIN_USERNAME || DEMO_USERNAME,
    password: process.env.ADMIN_PASSWORD || DEMO_PASSWORD,
  };
}

function secret() {
  return process.env.ADMIN_SESSION_SECRET || "ferngrid-admin-demo-secret-change-me";
}

const encoder = new TextEncoder();

function toBase64Url(bytes: ArrayBuffer): string {
  let s = "";
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> | null {
  try {
    const b64 = text.replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

function hmacKey() {
  return crypto.subtle.importKey("raw", encoder.encode(secret()), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

/** Cookie value: `<username>.<expires-ms>.<signature>`. */
export async function createSessionToken(username: string): Promise<string> {
  const payload = `${encodeURIComponent(username)}.${Date.now() + SESSION_MAX_AGE * 1000}`;
  const sig = await crypto.subtle.sign("HMAC", await hmacKey(), encoder.encode(payload));
  return `${payload}.${toBase64Url(sig)}`;
}

/** Returns the signed-in username, or null when the token is missing, forged or expired. */
export async function verifySessionToken(token: string | undefined): Promise<string | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [user, expires, sig] = parts;
  const sigBytes = fromBase64Url(sig);
  if (!sigBytes) return null;
  const ok = await crypto.subtle.verify("HMAC", await hmacKey(), sigBytes, encoder.encode(`${user}.${expires}`));
  if (!ok || !(Number(expires) > Date.now())) return null;
  return decodeURIComponent(user);
}

/** Constant-time string comparison (via HMAC digests, so lengths may differ). */
export async function safeEqual(a: string, b: string): Promise<boolean> {
  const key = await hmacKey();
  const [da, db] = await Promise.all([
    crypto.subtle.sign("HMAC", key, encoder.encode(a)),
    crypto.subtle.sign("HMAC", key, encoder.encode(b)),
  ]);
  const x = new Uint8Array(da);
  const y = new Uint8Array(db);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

/** Only same-site admin paths are allowed as a post-login destination. */
export function safeNext(next: unknown): string {
  const n = typeof next === "string" ? next : "";
  return n === ADMIN_HOME || n.startsWith(`${ADMIN_HOME}/`) ? n : ADMIN_HOME;
}
