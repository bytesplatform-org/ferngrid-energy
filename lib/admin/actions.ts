"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  LOGIN_PATH,
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  adminCredentials,
  createSessionToken,
  safeEqual,
  safeNext,
} from "./session";

export type SignInState = { error: string; username: string } | null;

export async function signIn(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!username || !password) return { error: "Enter your username and password.", username };

  const creds = adminCredentials();
  const [userOk, passOk] = await Promise.all([safeEqual(username, creds.username), safeEqual(password, creds.password)]);
  if (!userOk || !passOk) return { error: "That username and password don't match.", username };

  (await cookies()).set(SESSION_COOKIE, await createSessionToken(username), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  redirect(safeNext(formData.get("next")));
}

export async function signOut() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect(LOGIN_PATH);
}
