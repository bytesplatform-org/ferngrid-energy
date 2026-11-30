"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  LOGIN_PATH,
  PLAN_COOKIE,
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  adminAccounts,
  createSessionToken,
  safeEqual,
  safeNext,
} from "./session";

export type SignInState = { error: string; username: string } | null;

export async function signIn(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!username || !password) return { error: "Enter your username and password.", username };

  // Check every account (no early exit), so timing doesn't reveal which usernames exist.
  let account: ReturnType<typeof adminAccounts>[number] | undefined;
  for (const a of adminAccounts()) {
    const [userOk, passOk] = await Promise.all([safeEqual(username, a.username), safeEqual(password, a.password)]);
    if (userOk && passOk) account ??= a;
  }
  if (!account) return { error: "That username and password don't match.", username };

  const store = await cookies();
  const options = { sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge: SESSION_MAX_AGE };
  store.set(SESSION_COOKIE, await createSessionToken(username, account.plan), { ...options, httpOnly: true });
  store.set(PLAN_COOKIE, account.plan, options);
  redirect(safeNext(formData.get("next"), account.plan));
}

export async function signOut() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  store.delete(PLAN_COOKIE);
  redirect(LOGIN_PATH);
}
