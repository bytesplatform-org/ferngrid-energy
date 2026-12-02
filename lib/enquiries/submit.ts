"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { serviceClient } from "@/lib/supabase/service";
import { sendEnquiryEmail } from "./email";
import { validateEnquiry, type EnquiryInput, type FieldErrors } from "./validate";

export type SubmitResult = { ok: true } | { ok: false; error: string; fieldErrors?: FieldErrors };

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

const clean = (v: unknown, max = 10_000) =>
  typeof v === "string" ? v.replace(/\u0000/g, "").trim().slice(0, max + 1) : "";

/**
 * Contact form submission. Validates, drops bots (honeypot), rate-limits per IP,
 * saves the enquiry, then emails it. Success is returned only once the enquiry
 * is saved; a failed email is logged and doesn't fail the submission.
 */
export async function submitEnquiry(raw: EnquiryInput & { website?: string; sourcePage?: string }): Promise<SubmitResult> {
  // Honeypot: a field people never see. Pretend it worked so bots don't adapt.
  if (clean(raw?.website)) return { ok: true };

  const input: EnquiryInput = {
    firstName: clean(raw?.firstName),
    lastName: clean(raw?.lastName),
    email: clean(raw?.email).toLowerCase(),
    phone: clean(raw?.phone),
    business: clean(raw?.business),
    message: clean(raw?.message),
    interests: Array.isArray(raw?.interests) ? [...new Set(raw.interests.map((i) => clean(i, 300)))].slice(0, 20) : [],
  };
  const fieldErrors = validateEnquiry(input);
  if (Object.keys(fieldErrors).length) {
    return { ok: false, error: "Please check the highlighted fields.", fieldErrors };
  }
  const sourcePage = clean(raw?.sourcePage, 200).startsWith("/") ? clean(raw?.sourcePage, 200) : null;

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

  const { data, error } = await db
    .from("enquiries")
    .insert({
      first_name: input.firstName,
      last_name: input.lastName,
      email: input.email,
      phone: input.phone || null,
      company: input.business || null,
      interests: input.interests,
      message: input.message || null,
      source_page: sourcePage,
      ip_hash: ipHash,
    })
    .select("id")
    .single();
  if (error || !data) {
    console.error("[enquiry] insert failed:", error?.message);
    return { ok: false, error: "Sorry, the form couldn't be sent." };
  }

  const emailed = await sendEnquiryEmail(input, { id: data.id, sourcePage });
  if (emailed) {
    const { error: updateError } = await db.from("enquiries").update({ email_sent: true }).eq("id", data.id);
    if (updateError) console.error("[enquiry] couldn't mark %s as emailed:", data.id, updateError.message);
  }
  return { ok: true };
}
