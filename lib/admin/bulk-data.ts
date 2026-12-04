import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { serverClient } from "@/lib/supabase/server";
import { emailConfig } from "@/lib/email/send";
import type { AudienceMember, BroadcastSummary } from "@/lib/marketing/audience";
import { buildAudience, bulkDailyLimit, sentInLastDay } from "@/lib/marketing/server";
import { requireAdmin } from "./auth";

export type BulkEmailData = {
  audience: AudienceMember[];
  broadcasts: BroadcastSummary[];
  sentToday: number;
  dailyLimit: number;
  forms: { id: string; name: string }[];
  emailReady: boolean;
  adminEmail: string;
};

export async function listBroadcasts(db: SupabaseClient): Promise<BroadcastSummary[]> {
  const { data, error } = await db
    .from("email_broadcasts")
    .select("id, name, subject, status, total, campaign_id, created_at, created_by_email, finished_at")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw new Error(`Couldn't load bulk emails: ${error.message}`);
  const ids = (data ?? []).map((b) => b.id);
  const counts = new Map<string, { sent: number; failed: number; queued: number }>();
  for (let from = 0; ids.length && from < 200_000; from += 1000) {
    const { data: rows, error: e } = await db
      .from("email_broadcast_recipients")
      .select("broadcast_id, status")
      .in("broadcast_id", ids)
      .range(from, from + 999);
    if (e) throw new Error(e.message);
    for (const r of rows ?? []) {
      const c = counts.get(r.broadcast_id) ?? { sent: 0, failed: 0, queued: 0 };
      if (r.status === "sent") c.sent++;
      else if (r.status === "failed") c.failed++;
      else if (r.status === "queued") c.queued++;
      counts.set(r.broadcast_id, c);
    }
    if (!rows || rows.length < 1000) break;
  }
  return (data ?? []).map((b) => ({
    id: b.id,
    name: b.name,
    subject: b.subject,
    status: b.status,
    total: b.total,
    campaignId: b.campaign_id,
    createdAt: b.created_at,
    createdByEmail: b.created_by_email,
    finishedAt: b.finished_at,
    ...(counts.get(b.id) ?? { sent: 0, failed: 0, queued: 0 }),
  }));
}

/** Everything Sales → Marketing's Audience and Bulk email tabs need (Platinum only). */
export async function loadBulkEmail(): Promise<BulkEmailData> {
  const admin = await requireAdmin("sales");
  const db = (await serverClient()) as unknown as SupabaseClient;
  const [audience, broadcasts, sentToday, forms] = await Promise.all([
    buildAudience(db),
    listBroadcasts(db),
    sentInLastDay(db),
    db
      .from("forms")
      .select("id, name")
      .order("sort_order")
      .then(({ data }) => data ?? []),
  ]);
  return { audience, broadcasts, sentToday, dailyLimit: bulkDailyLimit(), forms, emailReady: emailConfig().ready, adminEmail: admin.email };
}
