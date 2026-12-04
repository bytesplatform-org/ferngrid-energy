import "server-only";
import { createHash } from "node:crypto";
import { after } from "next/server";
import { headers } from "next/headers";
import { serviceClient } from "@/lib/supabase/service";
import type { Values } from "@/lib/forms/types";
import { loadEmailSettings } from "@/lib/email/settings-server";
import { sendAutoReply, sendEnquiryEmail, type EnquiryEmailData } from "./email";

/**
 * Saving a form submission, shared by the contact form and the forms built in
 * the admin: per-IP rate limit, insert with the service role, then the team
 * notification and (if switched on) the automatic reply to the visitor.
 */

/** Per-IP limit: at most 5 enquiries in 10 minutes and 20 in a day. */
const WINDOWS = [
  { ms: 10 * 60_000, max: 5 },
  { ms: 24 * 60 * 60_000, max: 20 },
];

/** First line of defence within one server instance (the database count below covers all instances). */
const recent = new Map<string, number[]>();
function burstLimited(key: string) {
  const now = Date.now();
  const hits = (recent.get(key) ?? []).filter((t) => now - t < WINDOWS[0].ms);
  hits.push(now);
  recent.set(key, hits);
  if (recent.size > 5000) recent.clear();
  return hits.length > WINDOWS[0].max;
}

async function clientIpHash() {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  const salt = process.env.RATE_LIMIT_SALT || "ferngrid-enquiries";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex");
}

export const clean = (v: unknown, max = 10_000) => (typeof v === "string" ? v.replace(/\u0000/g, "").trim().slice(0, max + 1) : "");

/** Only the form's own keys; strings trimmed, lists de-duplicated. */
export function cleanValues(raw: unknown, ids: string[]): Values {
  const out: Values = {};
  const src = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  for (const id of ids) {
    const v = src[id];
    if (Array.isArray(v)) out[id] = [...new Set(v.map((x) => clean(x, 300)).filter(Boolean))].slice(0, 50);
    else out[id] = clean(v, 5000);
  }
  return out;
}

export const answerText = (v: string | string[] | undefined) => (Array.isArray(v) ? v.join("\n") : (v ?? ""));

export type SaveResult = { ok: true } | { ok: false; error: string };

export async function saveEnquiry(
  data: EnquiryEmailData,
  form: { id: string; name: string; notifyTo?: string[] },
  sourcePage: string | null,
): Promise<SaveResult> {
  let db;
  try {
    db = serviceClient();
  } catch (e) {
    console.error("[enquiry] not saved:", e);
    return { ok: false, error: "Sorry, the form couldn't be sent." };
  }

  const ipHash = await clientIpHash();
  if (burstLimited(ipHash)) return { ok: false, error: "Too many messages in a short time. Please try again in a few minutes." };
  for (const w of WINDOWS) {
    const { count, error } = await db
      .from("enquiries")
      .select("id", { count: "exact", head: true })
      .eq("ip_hash", ipHash)
      .gte("created_at", new Date(Date.now() - w.ms).toISOString());
    if (error) console.error("[enquiry] rate-limit check failed:", error.message);
    else if ((count ?? 0) >= w.max) return { ok: false, error: "Too many messages in a short time. Please try again later." };
  }

  const { data: row, error } = await db
    .from("enquiries")
    .insert({
      first_name: data.firstName,
      last_name: data.lastName,
      email: data.email,
      phone: data.phone || null,
      company: data.business || null,
      interests: data.interests,
      message: data.message || null,
      source_page: sourcePage,
      ip_hash: ipHash,
      form_id: form.id,
      answers: data.answers,
    })
    .select("id, created_at")
    .single();
  if (error || !row) {
    console.error("[enquiry] insert failed:", error?.message);
    return { ok: false, error: "Sorry, the form couldn't be sent." };
  }

  const meta = { id: row.id as string, sourcePage, createdAt: row.created_at as string, formId: form.id, formName: form.name, notifyTo: form.notifyTo };
  const settings = await loadEmailSettings();
  const emailed = await sendEnquiryEmail(data, meta, settings);
  if (emailed) {
    const { error: updateError } = await db.from("enquiries").update({ email_sent: true }).eq("id", row.id);
    if (updateError) console.error("[enquiry] couldn't mark %s as emailed:", row.id, updateError.message);
  }
  // The visitor's confirmation can go after the response: they already see "sent".
  after(() => sendAutoReply(data, meta, settings));
  return { ok: true };
}
