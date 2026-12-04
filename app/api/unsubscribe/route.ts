import { serviceClient } from "@/lib/supabase/service";
import { emailFromToken } from "@/lib/marketing/server";

/**
 * One-click unsubscribe (RFC 8058): mail apps POST here from the
 * List-Unsubscribe header of a bulk email, without opening the page.
 */
export async function POST(request: Request) {
  const email = emailFromToken(new URL(request.url).searchParams.get("t"));
  if (!email) return new Response("Invalid link", { status: 400 });
  const { error } = await serviceClient().from("email_unsubscribes").upsert({ email, reason: "One-click unsubscribe" }, { onConflict: "email", ignoreDuplicates: true });
  if (error) {
    console.error("[unsubscribe] one-click:", error.message);
    return new Response("Try again later", { status: 500 });
  }
  return new Response("Unsubscribed", { status: 200 });
}
