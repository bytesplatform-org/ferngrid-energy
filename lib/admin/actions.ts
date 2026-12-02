"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { serverClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { PLAN_COOKIE, isPlan } from "./plans";
import { LOGIN_PATH, safeNext } from "./session";

export type SignInState = { error: string; email: string } | null;

const cookieOptions = { sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/" };

export async function signIn(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password.", email };
  if (!isSupabaseConfigured()) return { error: "Sign-in isn't set up yet: the Supabase project isn't connected.", email };

  const supabase = await serverClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    // Same message for an unknown email and a wrong password.
    return { error: "That email and password don't match.", email };
  }

  // Signing in proves who you are; the admins table decides whether you get in.
  const { data: row } = await supabase.from("admins").select("plan").eq("user_id", data.user.id).maybeSingle();
  if (!row || !isPlan(row.plan)) {
    await supabase.auth.signOut();
    return { error: "That account doesn't have access to the admin panel.", email };
  }

  (await cookies()).set(PLAN_COOKIE, row.plan, cookieOptions);
  redirect(safeNext(formData.get("next"), row.plan));
}

export async function signOut() {
  if (isSupabaseConfigured()) {
    const supabase = await serverClient();
    await supabase.auth.signOut();
  }
  (await cookies()).delete(PLAN_COOKIE);
  redirect(LOGIN_PATH);
}
