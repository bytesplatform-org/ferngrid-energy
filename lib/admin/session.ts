/**
 * Admin sign-in paths and redirects. Sign-in itself is Supabase Auth (email and
 * password); access is granted only to users listed in the `admins` table, and
 * their plan comes from that row. Checked in proxy.ts on every /admin request,
 * again in the admin layout, and in every admin Server Action and Route Handler
 * (lib/admin/auth.ts).
 *
 * No server-only imports, so proxy.ts can use it.
 */
import type { Plan } from "./plans";

export const LOGIN_PATH = "/admin-login";
export const ADMIN_HOME = "/admin";

/** Where each plan lands after signing in (Gold has no dashboard). */
export const PLAN_HOME: Record<Plan, string> = { platinum: ADMIN_HOME, gold: "/admin/home" };

/** `?error=` values the sign-in page explains. */
export const LOGIN_ERRORS = {
  "no-access": "That account doesn't have access to the admin panel.",
  expired: "Your session ended. Sign in again.",
} as const;

/** Only same-site admin paths are allowed as a post-login destination. */
export function safeNext(next: unknown, plan: Plan = "platinum"): string {
  const n = typeof next === "string" ? next : "";
  if (n.startsWith("//") || n.includes("\\")) return PLAN_HOME[plan];
  return n.startsWith(`${ADMIN_HOME}/`) || (n === ADMIN_HOME && plan === "platinum") ? n : PLAN_HOME[plan];
}
