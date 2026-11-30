/**
 * Demo admin session: one account per plan, checked on the server, and an
 * HMAC-signed cookie that `proxy.ts` verifies on every /admin request. The plan
 * is part of the signed cookie, so it can't be changed from the browser.
 *
 * Credentials come from ADMIN_USERNAME / ADMIN_PASSWORD (Platinum) and
 * ADMIN_GOLD_USERNAME / ADMIN_GOLD_PASSWORD (Gold), with demo defaults below; the
 * cookie is signed with ADMIN_SESSION_SECRET. When Supabase is connected this file
 * is replaced by Supabase Auth; the cookie names and redirects stay the same.
 *
 * Uses Web Crypto only, so it runs anywhere proxy.ts can.
 */

import { isPlan, PLAN_COOKIE, type Plan } from "./plans";

export { PLAN_COOKIE };

export const SESSION_COOKIE = "fg_admin_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days, in seconds

export const LOGIN_PATH = "/admin-login";
export const ADMIN_HOME = "/admin";

export const DEMO_USERNAME = "admin";
export const DEMO_PASSWORD = "ferngrid-demo";
export const GOLD_DEMO_USERNAME = "gold";
export const GOLD_DEMO_PASSWORD = "ferngrid-gold";

/** Where each plan lands after signing in (Gold has no dashboard). */
export const PLAN_HOME: Record<Plan, string> = { platinum: ADMIN_HOME, gold: "/admin/home" };

export function adminAccounts(): { plan: Plan; username: string; password: string }[] {
  return [
    {
      plan: "platinum",
      username: process.env.ADMIN_USERNAME || DEMO_USERNAME,
      password: process.env.ADMIN_PASSWORD || DEMO_PASSWORD,
    },
    {
      plan: "gold",
      username: process.env.ADMIN_GOLD_USERNAME || GOLD_DEMO_USERNAME,
      password: process.env.ADMIN_GOLD_PASSWORD || GOLD_DEMO_PASSWORD,
    },
  ];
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

/** Cookie value: `<username>.<plan>.<expires-ms>.<signature>`. */
export async function createSessionToken(username: string, plan: Plan): Promise<string> {
  const payload = `${encodeURIComponent(username)}.${plan}.${Date.now() + SESSION_MAX_AGE * 1000}`;
  const sig = await crypto.subtle.sign("HMAC", await hmacKey(), encoder.encode(payload));
  return `${payload}.${toBase64Url(sig)}`;
}

/** Returns the signed-in user and plan, or null when the token is missing, forged or expired. */
export async function verifySessionToken(token: string | undefined): Promise<{ username: string; plan: Plan } | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const [user, plan, expires, sig] = parts;
  if (!isPlan(plan)) return null;
  const sigBytes = fromBase64Url(sig);
  if (!sigBytes) return null;
  const ok = await crypto.subtle.verify("HMAC", await hmacKey(), sigBytes, encoder.encode(`${user}.${plan}.${expires}`));
  if (!ok || !(Number(expires) > Date.now())) return null;
  return { username: decodeURIComponent(user), plan };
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
export function safeNext(next: unknown, plan: Plan = "platinum"): string {
  const n = typeof next === "string" ? next : "";
  return n.startsWith(`${ADMIN_HOME}/`) || (n === ADMIN_HOME && plan === "platinum") ? n : PLAN_HOME[plan];
}
