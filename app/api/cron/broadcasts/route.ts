import { serviceClient } from "@/lib/supabase/service";
import { sendQueued } from "@/lib/marketing/server";

/**
 * Sends the next batch of queued bulk emails (Resend's free plan allows 100 a
 * day). Called once a day by Vercel Cron (vercel.json), which sends
 * "Authorization: Bearer $CRON_SECRET".
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  try {
    const report = await sendQueued(serviceClient());
    return Response.json(report);
  } catch (err) {
    console.error("[cron broadcasts]", err);
    return Response.json({ error: "failed" }, { status: 500 });
  }
}
