import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_HOME, LOGIN_PATH, SESSION_COOKIE, verifySessionToken } from "@/lib/admin/session";

/**
 * Admin gate. Signed out: /admin/* redirects to /admin-login (remembering where
 * you were going). Signed in: /admin-login redirects to /admin.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const user = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);

  if (pathname === LOGIN_PATH) {
    return user ? NextResponse.redirect(new URL(ADMIN_HOME, request.url)) : NextResponse.next();
  }

  if (!user) {
    const url = new URL(LOGIN_PATH, request.url);
    if (pathname !== ADMIN_HOME) url.searchParams.set("next", pathname + search);
    const res = NextResponse.redirect(url);
    // Drop a stale or forged cookie so it isn't re-checked on every request.
    if (request.cookies.has(SESSION_COOKIE)) res.cookies.delete(SESSION_COOKIE);
    return res;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin", "/admin/:path*", "/admin-login"],
};
