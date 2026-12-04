"use server";

import { refresh } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { serverClient } from "@/lib/supabase/server";
import { emailConfig, sendEmail } from "@/lib/email/send";
import { loadEmailSettings } from "@/lib/email/settings-server";
import { BULK_LIMITS, matches, normalizeFilters, type AudienceFilters } from "@/lib/marketing/audience";
import { buildAudience, bulkEmail, sendQueued, type SendReport } from "@/lib/marketing/server";
import { adminAction, type ActionResult } from "./auth";

export type BulkDraft = { name: string; subject: string; body: string; filters: AudienceFilters; campaignId: string | null };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const db = async () => (await serverClient()) as unknown as SupabaseClient;

function clean(d: BulkDraft) {
  return {
    name: String(d?.name ?? "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, BULK_LIMITS.name),
    subject: String(d?.subject ?? "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, BULK_LIMITS.subject),
    body: String(d?.body ?? "")
      .replace(/\r\n/g, "\n")
      .trim()
      .slice(0, BULK_LIMITS.body),
    filters: normalizeFilters(d?.filters),
    campaignId: typeof d?.campaignId === "string" && d.campaignId ? d.campaignId.slice(0, 64) : null,
  };
}

/** The email for the first matching person (or a sample), as HTML. */
export async function previewBulk(draft: BulkDraft): Promise<ActionResult<{ subject: string; html: string; to: string }>> {
  return adminAction("sales", async () => {
    const d = clean(draft);
    const audience = await buildAudience(await db());
    const first = audience.find((m) => matches(m, d.filters)) ?? { email: "jordan.lee@example.com", firstName: "Jordan", lastName: "Lee", company: "Example Power Co." };
    const e = bulkEmail({ subject: d.subject || "(no subject)", body: d.body || " " }, first, await loadEmailSettings());
    return { ok: true, data: { subject: e.subject, html: e.html, to: first.email } };
  });
}

/** Sends the email (filled in for the first matching person) to the signed-in admin. */
export async function sendBulkTest(draft: BulkDraft): Promise<ActionResult<{ to: string }>> {
  return adminAction("sales", async (admin) => {
    const d = clean(draft);
    if (!d.subject || !d.body) return { ok: false, error: "Write a subject and a message first." };
    if (!emailConfig().ready) return { ok: false, error: "Email isn't set up yet: add RESEND_API_KEY, CONTACT_FROM and CONTACT_TO to the server's environment." };
    const audience = await buildAudience(await db());
    const first = audience.find((m) => matches(m, d.filters)) ?? { email: admin.email, firstName: "", lastName: "", company: "" };
    const e = bulkEmail(d, first, await loadEmailSettings());
    const res = await sendEmail({ to: [admin.email], subject: `[Test] ${e.subject}`, html: e.html, text: e.text });
    if (!res.ok) return { ok: false, error: res.error };
    return { ok: true, data: { to: admin.email } };
  });
}

/**
 * Creates a bulk email for everyone matching the filters (worked out again
 * here, so the list is current), queues them all, and sends the first batch
 * straight away within the daily limit. The rest go out day by day.
 */
export async function createBroadcast(draft: BulkDraft): Promise<ActionResult<{ id: string; total: number; report: SendReport }>> {
  return adminAction("sales", async (admin) => {
    const d = clean(draft);
    if (!d.name) return { ok: false, error: "Give the bulk email a name (only you see it)." };
    if (!d.subject) return { ok: false, error: "Write a subject." };
    if (d.body.length < 2) return { ok: false, error: "Write a message." };
    if (!emailConfig().ready) return { ok: false, error: "Email isn't set up yet: add RESEND_API_KEY, CONTACT_FROM and CONTACT_TO to the server's environment." };

    const client = await db();
    // A campaign made a moment ago may not be saved yet; link it only if it exists.
    if (d.campaignId) {
      const { data: c } = await client.from("sales_campaigns").select("id").eq("id", d.campaignId).maybeSingle();
      if (!c) d.campaignId = null;
    }
    const recipients = (await buildAudience(client)).filter((m) => matches(m, d.filters) && EMAIL.test(m.email));
    if (!recipients.length) return { ok: false, error: "Nobody matches these filters." };
    if (recipients.length > 10_000) return { ok: false, error: "Up to 10,000 people per bulk email." };

    const { data: b, error } = await client
      .from("email_broadcasts")
      .insert({ name: d.name, subject: d.subject, body: d.body, filters: d.filters, campaign_id: d.campaignId, total: recipients.length, created_by_email: admin.email })
      .select("id")
      .single();
    if (error) throw new Error(`Couldn't create it: ${error.message}`);
    for (let i = 0; i < recipients.length; i += 500) {
      const rows = recipients.slice(i, i + 500).map((m) => ({
        broadcast_id: b.id,
        email: m.email,
        first_name: m.firstName.slice(0, 100),
        last_name: m.lastName.slice(0, 100),
        company: m.company.slice(0, 200),
      }));
      const { error: e } = await client.from("email_broadcast_recipients").insert(rows);
      if (e) {
        await client.from("email_broadcasts").delete().eq("id", b.id);
        throw new Error(`Couldn't queue the recipients: ${e.message}`);
      }
    }
    const report = await sendQueued(client, b.id);
    refresh();
    return { ok: true, data: { id: b.id, total: recipients.length, report } };
  });
}

/** Sends the next batch now (within the daily limit) instead of waiting for the daily run. */
export async function sendNextBatch(id?: string): Promise<ActionResult<SendReport>> {
  return adminAction("sales", async () => {
    if (id && !UUID.test(id)) return { ok: false, error: "Invalid request." };
    const report = await sendQueued(await db(), id);
    refresh();
    return { ok: true, data: report };
  });
}

/** Stops a bulk email: anyone still queued is skipped. */
export async function cancelBroadcast(id: string): Promise<ActionResult> {
  return adminAction("sales", async () => {
    if (!UUID.test(id)) return { ok: false, error: "Invalid request." };
    const client = await db();
    await client.from("email_broadcast_recipients").update({ status: "skipped", error: "Cancelled" }).eq("broadcast_id", id).eq("status", "queued");
    const { error } = await client.from("email_broadcasts").update({ status: "cancelled", finished_at: new Date().toISOString() }).eq("id", id).eq("status", "sending");
    if (error) throw new Error(error.message);
    refresh();
    return { ok: true };
  });
}

/* ---- the audience --------------------------------------------------------- */

export type SubscriberInput = { email: string; firstName?: string; lastName?: string; company?: string; lists?: string[] };

const cleanLists = (lists: unknown) =>
  [...new Set((Array.isArray(lists) ? lists : []).map((l) => String(l).replace(/\s+/g, " ").trim().slice(0, 60)).filter(Boolean))].slice(0, 50);

/** Adds people to the audience (or to more lists); `replaceLists` sets their lists exactly. */
export async function saveSubscribers(
  people: SubscriberInput[],
  opts: { lists?: string[]; source?: "manual" | "import"; replaceLists?: boolean } = {},
): Promise<ActionResult<{ added: number; invalid: number }>> {
  return adminAction("sales", async () => {
    if (!Array.isArray(people) || people.length > 5000) return { ok: false, error: "Up to 5,000 people at a time." };
    const extra = cleanLists(opts.lists);
    const valid = people
      .map((p) => ({
        ...p,
        email: String(p?.email ?? "")
          .trim()
          .toLowerCase(),
      }))
      .filter((p) => EMAIL.test(p.email) && p.email.length <= 254);
    const invalid = people.length - valid.length;
    if (!valid.length) return { ok: false, error: "No valid email addresses found." };
    const client = await db();
    const { data: existing } = await client
      .from("email_subscribers")
      .select("email, lists")
      .in("email", valid.map((p) => p.email).slice(0, 5000));
    const had = new Map((existing ?? []).map((r) => [r.email as string, (r.lists as string[]) ?? []]));
    const byEmail = new Map<string, Record<string, unknown>>();
    for (const p of valid) {
      const own = cleanLists(p.lists);
      byEmail.set(p.email, {
        email: p.email,
        first_name: String(p.firstName ?? "")
          .trim()
          .slice(0, 100),
        last_name: String(p.lastName ?? "")
          .trim()
          .slice(0, 100),
        company: String(p.company ?? "")
          .trim()
          .slice(0, 200),
        lists: opts.replaceLists ? [...new Set([...own, ...extra])] : [...new Set([...(had.get(p.email) ?? []), ...own, ...extra])].slice(0, 50),
        source: opts.source === "import" ? "import" : "manual",
      });
    }
    const rows = [...byEmail.values()];
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await client.from("email_subscribers").upsert(rows.slice(i, i + 500));
      if (error) throw new Error(`Couldn't save: ${error.message}`);
    }
    refresh();
    return { ok: true, data: { added: rows.length, invalid } };
  });
}

/** Takes someone off the sign-up list (their enquiries and CRM record stay). */
export async function removeSubscriber(email: string): Promise<ActionResult> {
  return adminAction("sales", async () => {
    const { error } = await (await db()).from("email_subscribers").delete().eq("email", String(email).toLowerCase());
    if (error) throw new Error(error.message);
    refresh();
    return { ok: true };
  });
}

/** Unsubscribes someone (no more bulk email), or puts them back when they've asked to be. */
export async function setUnsubscribed(email: string, unsubscribed: boolean): Promise<ActionResult> {
  return adminAction("sales", async () => {
    const e = String(email).trim().toLowerCase();
    if (!EMAIL.test(e)) return { ok: false, error: "Invalid email." };
    const client = await db();
    const { error } = unsubscribed
      ? await client.from("email_unsubscribes").upsert({ email: e, reason: "Set in the admin" }, { onConflict: "email", ignoreDuplicates: true })
      : await client.from("email_unsubscribes").delete().eq("email", e);
    if (error) throw new Error(error.message);
    refresh();
    return { ok: true };
  });
}
