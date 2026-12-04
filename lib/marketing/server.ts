import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SITE } from "@/lib/content";
import { renderEmail, textToParagraphs } from "@/lib/email/layout";
import { emailConfig } from "@/lib/email/send";
import { loadEmailSettings } from "@/lib/email/settings-server";
import type { EmailSettings } from "@/lib/email/settings";
import { loadSales } from "@/lib/admin/sales-db";
import { fillBulk, type AudienceMember } from "./audience";

/* ---- audience ------------------------------------------------------------- */

async function all<T>(q: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>, cap = 20_000): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; from < cap; from += 1000) {
    const { data, error } = await q(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

const splitName = (name: string) => {
  const parts = name.trim().split(/\s+/);
  return { firstName: parts[0] ?? "", lastName: parts.slice(1).join(" ") };
};

/** Everyone with an address, merged by email (see lib/marketing/audience.ts). */
export async function buildAudience(db: SupabaseClient): Promise<AudienceMember[]> {
  type Enq = { email: string; first_name: string; last_name: string; company: string | null; form_id: string; interests: string[]; status: string; answers: { label: string; value: string }[] | null; created_at: string };
  type Sub = { email: string; first_name: string; last_name: string; company: string; lists: string[]; created_at: string };
  type Sent = { email: string; sent_at: string };
  const [enquiries, subscribers, unsubscribes, sent, sales] = await Promise.all([
    all<Enq>((a, b) => db.from("enquiries").select("email, first_name, last_name, company, form_id, interests, status, answers, created_at").order("created_at").range(a, b)),
    all<Sub>((a, b) => db.from("email_subscribers").select("email, first_name, last_name, company, lists, created_at").order("created_at").range(a, b)),
    all<{ email: string }>((a, b) => db.from("email_unsubscribes").select("email").range(a, b)),
    all<Sent>((a, b) => db.from("email_broadcast_recipients").select("email, sent_at").eq("status", "sent").range(a, b), 100_000),
    loadSales(db),
  ]);

  const map = new Map<string, AudienceMember>();
  const get = (rawEmail: string, seen: string) => {
    const email = rawEmail.trim().toLowerCase();
    let m = map.get(email);
    if (!m) {
      m = {
        email,
        firstName: "",
        lastName: "",
        company: "",
        sources: [],
        lists: [],
        forms: [],
        interests: [],
        statuses: [],
        answers: [],
        firstSeen: seen,
        lastEnquiryAt: null,
        region: null,
        peakMw: null,
        fuels: [],
        readiness: null,
        accountSource: null,
        role: null,
        title: null,
        dealStages: [],
        booked: false,
        questionnaire: "none",
        unsubscribed: false,
        lastBulkAt: null,
        bulkCount: 0,
      };
      map.set(email, m);
    }
    if (seen < m.firstSeen) m.firstSeen = seen;
    return m;
  };
  const add = <T>(list: T[], v: T) => {
    if (!list.includes(v)) list.push(v);
  };
  const name = (m: AudienceMember, first: string, last: string, company: string) => {
    if (!m.firstName && first) m.firstName = first;
    if (!m.lastName && last) m.lastName = last;
    if (!m.company && company) m.company = company;
  };

  // Newest enquiry's name wins: walk oldest → newest and overwrite.
  for (const e of enquiries) {
    if (!e.email?.includes("@")) continue;
    const m = get(e.email, e.created_at);
    m.firstName = e.first_name || m.firstName;
    m.lastName = e.last_name || m.lastName;
    m.company = e.company || m.company;
    add(m.sources, "enquiry");
    add(m.forms, e.form_id || "contact");
    for (const i of e.interests ?? []) add(m.interests, i);
    add(m.statuses, e.status);
    for (const a of e.answers ?? []) if (a?.label) m.answers.push({ label: a.label, value: String(a.value ?? "") });
    if (!m.lastEnquiryAt || e.created_at > m.lastEnquiryAt) m.lastEnquiryAt = e.created_at;
  }
  for (const s of subscribers) {
    const m = get(s.email, s.created_at);
    name(m, s.first_name, s.last_name, s.company);
    add(m.sources, "signup");
    for (const l of s.lists ?? []) add(m.lists, l);
  }
  const accounts = new Map(sales.accounts.map((a) => [a.id, a]));
  for (const c of sales.contacts) {
    if (!c.email?.includes("@")) continue;
    const acc = accounts.get(c.accountId);
    const m = get(c.email, acc?.createdAt ?? new Date().toISOString());
    const n = splitName(c.name);
    name(m, n.firstName, n.lastName, acc?.name ?? "");
    add(m.sources, "crm");
    m.role ??= c.role;
    m.title ??= c.title || null;
    if (acc) {
      m.region ??= acc.region;
      m.peakMw ??= acc.peakMw;
      for (const f of acc.fuels ?? []) add(m.fuels, f);
      m.readiness ??= acc.readiness;
      m.accountSource ??= acc.source;
    }
    for (const d of sales.deals) if (d.contactId === c.id || (d.accountId === c.accountId && !sales.contacts.some((x) => x.id === d.contactId))) add(m.dealStages, d.stage);
    if (sales.bookings.some((b) => b.contactId === c.id)) m.booked = true;
    const qs = sales.questionnaires.filter((q) => q.contactId === c.id);
    if (qs.some((q) => q.returnedAt)) m.questionnaire = "returned";
    else if (qs.length && m.questionnaire === "none") m.questionnaire = "sent";
  }
  for (const u of unsubscribes) {
    const m = map.get(u.email);
    if (m) m.unsubscribed = true;
  }
  for (const s of sent) {
    const m = map.get(s.email);
    if (!m) continue;
    m.bulkCount++;
    if (!m.lastBulkAt || s.sent_at > m.lastBulkAt) m.lastBulkAt = s.sent_at;
  }
  return [...map.values()].sort((a, b) => b.firstSeen.localeCompare(a.firstSeen));
}

/* ---- unsubscribe links ---------------------------------------------------- */

function secret() {
  const s = process.env.UNSUBSCRIBE_SECRET?.trim();
  if (s) return s;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("Set UNSUBSCRIBE_SECRET (or SUPABASE_SERVICE_ROLE_KEY) on the server.");
  return createHash("sha256").update(`unsubscribe:${key}`).digest("hex");
}
const sign = (email: string) => createHmac("sha256", secret()).update(email).digest("base64url").slice(0, 32);

/** A token that proves the link came from us, so nobody can unsubscribe someone else. */
export function unsubscribeToken(email: string) {
  return `${Buffer.from(email.toLowerCase()).toString("base64url")}.${sign(email.toLowerCase())}`;
}

export function emailFromToken(token: string | null | undefined): string | null {
  if (!token || typeof token !== "string" || token.length > 600) return null;
  const [b64, sig] = token.split(".");
  if (!b64 || !sig) return null;
  let email: string;
  try {
    email = Buffer.from(b64, "base64url").toString("utf8").toLowerCase();
  } catch {
    return null;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  const want = Buffer.from(sign(email));
  const got = Buffer.from(sig);
  return want.length === got.length && timingSafeEqual(want, got) ? email : null;
}

export const unsubscribeUrl = (email: string) => `${SITE.url}/unsubscribe?t=${unsubscribeToken(email)}`;

/* ---- the email ------------------------------------------------------------ */

export type BulkRecipient = { email: string; firstName: string; lastName: string; company: string };

export function bulkEmail(b: { subject: string; body: string }, r: BulkRecipient, s: EmailSettings) {
  const body = fillBulk(b.body, r);
  const subject = fillBulk(b.subject, r).replace(/\s+/g, " ").trim();
  const unsub = unsubscribeUrl(r.email);
  const html = renderEmail(
    {
      preheader: body.replace(/\s+/g, " ").slice(0, 140),
      bodyHtml: textToParagraphs(body),
      footnote: `You're receiving this because you've been in touch with ${SITE.shortName}.`,
      unsubscribeUrl: unsub,
    },
    s.design,
  );
  const text = `${body}\n\n${SITE.name} · ${SITE.url} · ${SITE.email}\nUnsubscribe: ${unsub}`;
  return { subject, html, text, unsub };
}

/* ---- sending -------------------------------------------------------------- */

/** Bulk emails per 24 hours. Resend's free plan allows 100 a day in all; the rest is left for form emails and replies. */
export const bulkDailyLimit = () => {
  const n = Number(process.env.BULK_DAILY_LIMIT);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 80;
};

export async function sentInLastDay(db: SupabaseClient) {
  const { count, error } = await db
    .from("email_broadcast_recipients")
    .select("email", { count: "exact", head: true })
    .eq("status", "sent")
    .gte("sent_at", new Date(Date.now() - 86_400_000).toISOString());
  if (error) throw new Error(error.message);
  return count ?? 0;
}

export type SendReport = { sent: number; failed: number; skipped: number; queued: number; limitReached: boolean; error?: string };

/**
 * Sends queued bulk emails, oldest broadcast first, up to what's left of the
 * daily limit, through Resend's batch API (100 per request). Anyone who
 * unsubscribed meanwhile is skipped. A broadcast with nothing left queued is
 * marked sent.
 */
export async function sendQueued(db: SupabaseClient, broadcastId?: string): Promise<SendReport> {
  const report: SendReport = { sent: 0, failed: 0, skipped: 0, queued: 0, limitReached: false };
  const { key, from, team, ready } = emailConfig();
  if (!ready || !key || !from) return { ...report, error: "Email isn't set up yet: add RESEND_API_KEY, CONTACT_FROM and CONTACT_TO to the server's environment." };

  let q = db.from("email_broadcasts").select("id, subject, body").eq("status", "sending").order("created_at");
  if (broadcastId) q = q.eq("id", broadcastId);
  const { data: broadcasts, error } = await q;
  if (error) throw new Error(error.message);
  const settings = await loadEmailSettings();
  const replyTo = settings.notification.recipients.length ? settings.notification.recipients : team;

  for (const b of broadcasts ?? []) {
    let allowance = bulkDailyLimit() - (await sentInLastDay(db));
    if (allowance <= 0) {
      report.limitReached = true;
      break;
    }
    const { data: rows, error: rowsError } = await db
      .from("email_broadcast_recipients")
      .select("email, first_name, last_name, company")
      .eq("broadcast_id", b.id)
      .eq("status", "queued")
      .order("email")
      .limit(Math.min(allowance, 1000));
    if (rowsError) throw new Error(rowsError.message);
    const queued = rows ?? [];

    // Unsubscribed since the broadcast was created: skip.
    const { data: gone } = queued.length ? await db.from("email_unsubscribes").select("email").in("email", queued.map((r) => r.email)) : { data: [] };
    const goneSet = new Set((gone ?? []).map((g) => g.email));
    const skip = queued.filter((r) => goneSet.has(r.email));
    if (skip.length) {
      await db.from("email_broadcast_recipients").update({ status: "skipped", error: "Unsubscribed" }).eq("broadcast_id", b.id).in("email", skip.map((r) => r.email));
      report.skipped += skip.length;
    }
    const todo = queued.filter((r) => !goneSet.has(r.email));

    for (let i = 0; i < todo.length && allowance > 0; i += 100) {
      const chunk = todo.slice(i, i + Math.min(100, allowance));
      const payload = chunk.map((r) => {
        const e = bulkEmail(b, { email: r.email, firstName: r.first_name, lastName: r.last_name, company: r.company }, settings);
        return {
          from,
          to: [r.email],
          subject: e.subject,
          html: e.html,
          text: e.text,
          ...(replyTo.length ? { reply_to: replyTo } : {}),
          headers: { "List-Unsubscribe": `<${e.unsub}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
        };
      });
      let res: Response;
      try {
        res = await fetch("https://api.resend.com/emails/batch", {
          method: "POST",
          headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(30_000),
        });
      } catch (err) {
        console.error("[bulk email] couldn't reach Resend", err);
        return { ...report, queued: await queuedCount(db, broadcastId), error: "Couldn't reach the email service. The rest stays queued." };
      }
      const body = (await res.json().catch(() => null)) as { data?: { id: string }[]; message?: string } | null;
      if (!res.ok) {
        const msg = (body?.message ?? `Resend returned ${res.status}`).slice(0, 400);
        console.error("[bulk email] batch failed: %d %s", res.status, msg);
        // Rate limit / quota / outage: leave them queued for the next run.
        if (res.status === 429 || res.status >= 500) return { ...report, limitReached: res.status === 429, queued: await queuedCount(db, broadcastId), error: msg };
        await db.from("email_broadcast_recipients").update({ status: "failed", error: msg }).eq("broadcast_id", b.id).in("email", chunk.map((r) => r.email));
        report.failed += chunk.length;
        continue;
      }
      const now = new Date().toISOString();
      await Promise.all(
        chunk.map((r, j) =>
          db
            .from("email_broadcast_recipients")
            .update({ status: "sent", sent_at: now, resend_id: body?.data?.[j]?.id ?? null, error: null })
            .eq("broadcast_id", b.id)
            .eq("email", r.email),
        ),
      );
      report.sent += chunk.length;
      allowance -= chunk.length;
    }

    const { count } = await db.from("email_broadcast_recipients").select("email", { count: "exact", head: true }).eq("broadcast_id", b.id).eq("status", "queued");
    if (!count) await db.from("email_broadcasts").update({ status: "sent", finished_at: new Date().toISOString() }).eq("id", b.id).eq("status", "sending");
    if (allowance <= 0 && count) report.limitReached = true;
  }
  report.queued = await queuedCount(db, broadcastId);
  return report;
}

async function queuedCount(db: SupabaseClient, broadcastId?: string) {
  let q = db.from("email_broadcast_recipients").select("email", { count: "exact", head: true }).eq("status", "queued");
  if (broadcastId) q = q.eq("broadcast_id", broadcastId);
  const { count } = await q;
  return count ?? 0;
}
