import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { PLAN_COOKIE, isPlan } from "@/lib/admin/plans";
import { LOGIN_PATH, PLAN_HOME } from "@/lib/admin/session";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, isSupabaseConfigured } from "@/lib/supabase/env";

/**
 * 1. /FAQ → /faq (308). Case-sensitive exact match: a next.config redirect
 *    ignores case, so a "/FAQ" rule there would loop on "/faq" itself.
 * 2. Admin gate. Refreshes the Supabase session cookie, sends signed-out
 *    visitors to /admin-login (remembering where they were going), turns away
 *    signed-in users who aren't in `admins`, and keeps the readable plan cookie
 *    equal to the plan in the database. The admin layout and every admin action
 *    check again on the server; this is the first line, not the only one.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname === "/FAQ") {
    return NextResponse.redirect(new URL(`/faq${search}`, request.url), 308);
  }
  // The matcher may not be case-sensitive (e.g. "/faq" can reach this file): only gate the admin.
  if (pathname !== "/admin" && !pathname.startsWith("/admin/") && pathname !== LOGIN_PATH) {
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });
  const plain = (to: string) => NextResponse.redirect(new URL(to, request.url));
  // A redirect must carry any refreshed session cookies the check below wrote.
  const redirectTo = (to: string) => {
    const res = plain(to);
    for (const c of response.cookies.getAll()) res.cookies.set(c);
    return res;
  };

  if (!isSupabaseConfigured()) {
    return pathname === LOGIN_PATH ? response : plain(LOGIN_PATH);
  }

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  const isLogin = pathname === LOGIN_PATH;

  if (!userId) {
    if (isLogin) return response;
    const target = new URL(LOGIN_PATH, request.url);
    if (pathname !== "/admin") target.searchParams.set("next", pathname + search);
    const res = redirectTo(target.pathname + target.search);
    res.cookies.delete(PLAN_COOKIE);
    return res;
  }

  const { data: row } = await supabase.from("admins").select("plan").eq("user_id", userId).maybeSingle();
  const plan = row && isPlan(row.plan) ? row.plan : null;

  if (!plan) {
    // Signed in, but not an admin: end that session and explain on the sign-in page.
    if (isLogin && request.nextUrl.searchParams.get("error") === "no-access") return response;
    await supabase.auth.signOut();
    const res = redirectTo(`${LOGIN_PATH}?error=no-access`);
    res.cookies.delete(PLAN_COOKIE);
    return res;
  }

  if (isLogin) return redirectTo(PLAN_HOME[plan]);

  if (request.cookies.get(PLAN_COOKIE)?.value !== plan) {
    response.cookies.set(PLAN_COOKIE, plan, { sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
  }
  return response;
}

export const config = {
  matcher: ["/admin", "/admin/:path*", "/admin-login", "/FAQ"],
};
