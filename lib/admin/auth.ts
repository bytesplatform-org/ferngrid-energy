import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { serverClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { areaLocked, isPlan, type Plan } from "./plans";
import { LOGIN_PATH } from "./session";

export type Admin = { userId: string; email: string; plan: Plan };

/**
 * The signed-in admin, or null. Verifies the Supabase session (getClaims checks
 * the token's signature) and then looks the user up in `admins`. Deduplicated
 * per request.
 */
export const getAdmin = cache(async (): Promise<Admin | null> => {
  if (!isSupabaseConfigured()) return null;
  const supabase = await serverClient();
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (error || !userId) return null;
  const { data: row } = await supabase.from("admins").select("email, plan").eq("user_id", userId).maybeSingle();
  if (!row || !isPlan(row.plan)) return null;
  return { userId, email: row.email, plan: row.plan };
});

export class AdminAccessError extends Error {}

/**
 * For admin pages: the admin, or a redirect to the sign-in page. Pass `area` for
 * sections a plan may not open (the page shows a locked panel instead, so this
 * throws rather than redirects).
 */
export async function requireAdmin(area?: "dashboard" | "enquiries" | "sales"): Promise<Admin> {
  const admin = await getAdmin();
  if (!admin) redirect(`${LOGIN_PATH}?error=expired`);
  if (area && areaLocked(admin.plan, area)) throw new AdminAccessError("Not included in your plan.");
  return admin;
}

/** Result shape for admin Server Actions. */
export type ActionResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };

/**
 * Wraps an admin Server Action: re-checks the session (never trusts the client),
 * optionally the plan, and turns thrown errors into a message for the UI.
 */
export async function adminAction<T>(
  area: "dashboard" | "enquiries" | "sales" | null,
  run: (admin: Admin) => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> {
  const admin = await getAdmin();
  if (!admin) return { ok: false, error: "Your session ended. Sign in again." };
  if (area && areaLocked(admin.plan, area)) return { ok: false, error: "Not included in your plan." };
  try {
    return await run(admin);
  } catch (e) {
    console.error("[admin action]", e);
    return { ok: false, error: e instanceof Error ? e.message : "Something went wrong." };
  }
}
