import { NextResponse, type NextRequest } from "next/server";
import { LOGIN_PATH, PLAN_COOKIE, PLAN_HOME, SESSION_COOKIE, verifySessionToken } from "@/lib/admin/session";

/**
 * Admin gate. Signed out: /admin/* redirects to /admin-login (remembering where
 * you were going). Signed in: /admin-login redirects to the plan's start page, and
 * the readable plan cookie is kept equal to the plan in the signed session.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const session = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);

  if (pathname === LOGIN_PATH) {
    return session ? NextResponse.redirect(new URL(PLAN_HOME[session.plan], request.url)) : NextResponse.next();
  }

  if (!session) {
    const url = new URL(LOGIN_PATH, request.url);
    if (pathname !== "/admin") url.searchParams.set("next", pathname + search);
    const res = NextResponse.redirect(url);
    // Drop a stale or forged cookie so it isn't re-checked on every request.
    if (request.cookies.has(SESSION_COOKIE)) res.cookies.delete(SESSION_COOKIE);
    res.cookies.delete(PLAN_COOKIE);
    return res;
  }

  const res = NextResponse.next();
  if (request.cookies.get(PLAN_COOKIE)?.value !== session.plan) {
    res.cookies.set(PLAN_COOKIE, session.plan, { sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
  }
  return res;
}

export const config = {
  matcher: ["/admin", "/admin/:path*", "/admin-login"],
};
