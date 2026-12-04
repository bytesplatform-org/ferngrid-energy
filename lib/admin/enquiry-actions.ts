"use server";

import { refresh } from "next/cache";
import { serverClient } from "@/lib/supabase/server";
import { isEnquiryStatus, type EnquiryStatus } from "@/lib/enquiries/types";
import { sendEnquiryEmail, sendEnquiryReply } from "@/lib/enquiries/email";
import { emailConfig } from "@/lib/email/send";
import { adminAction, type ActionResult } from "./auth";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function setEnquiryStatus(id: string, status: EnquiryStatus): Promise<ActionResult> {
  return adminAction("enquiries", async () => {
    if (!UUID.test(id) || !isEnquiryStatus(status)) return { ok: false, error: "Invalid request." };
    const supabase = await serverClient();
    const { error, count } = await supabase.from("enquiries").update({ status }, { count: "exact" }).eq("id", id);
    if (error) throw new Error(error.message);
    if (!count) return { ok: false, error: "That enquiry no longer exists." };
    // Fresh inbox data comes back with this response, so the optimistic change hands over without a flicker.
    refresh();
    return { ok: true };
  });
}

/** Sets (ISO date-time) or clears (null) the follow-up deadline. */
export async function setEnquiryFollowUp(id: string, at: string | null): Promise<ActionResult> {
  return adminAction("enquiries", async () => {
    if (!UUID.test(id)) return { ok: false, error: "Invalid request." };
    let value: string | null = null;
    if (at !== null) {
      const t = typeof at === "string" ? Date.parse(at) : NaN;
      const year = 365 * 24 * 3600_000;
      if (!Number.isFinite(t) || Math.abs(t - Date.now()) > 3 * year) return { ok: false, error: "Pick a valid date." };
      value = new Date(t).toISOString();
    }
    const supabase = await serverClient();
    const { error, count } = await supabase.from("enquiries").update({ follow_up_at: value }, { count: "exact" }).eq("id", id);
    if (error) throw new Error(error.message);
    if (!count) return { ok: false, error: "That enquiry no longer exists." };
    refresh();
    return { ok: true };
  });
}

export async function saveEnquiryNotes(id: string, notes: string): Promise<ActionResult> {
  return adminAction("enquiries", async () => {
    if (!UUID.test(id) || typeof notes !== "string") return { ok: false, error: "Invalid request." };
    if (notes.length > 10_000) return { ok: false, error: "Notes are limited to 10,000 characters." };
    const supabase = await serverClient();
    const { error } = await supabase.from("enquiries").update({ notes: notes.trim() || null }).eq("id", id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
}

export async function deleteEnquiry(id: string): Promise<ActionResult> {
  return adminAction("enquiries", async () => {
    if (!UUID.test(id)) return { ok: false, error: "Invalid request." };
    const supabase = await serverClient();
    const { error } = await supabase.from("enquiries").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
}

/* ---- email ------------------------------------------------------------------ */

export type EnquiryReply = { id: string; subject: string; body: string; toEmail: string; sentByEmail: string | null; createdAt: string };

/** Replies already sent to this enquiry from the admin panel, newest first. */
export async function listEnquiryReplies(id: string): Promise<ActionResult<EnquiryReply[]>> {
  return adminAction("enquiries", async () => {
    if (!UUID.test(id)) return { ok: false, error: "Invalid request." };
    const supabase = await serverClient();
    const { data, error } = await supabase
      .from("enquiry_replies")
      .select("id, subject, body, to_email, sent_by_email, created_at")
      .eq("enquiry_id", id)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return {
      ok: true,
      data: (data ?? []).map((r) => ({ id: r.id, subject: r.subject, body: r.body, toEmail: r.to_email, sentByEmail: r.sent_by_email, createdAt: r.created_at })),
    };
  });
}

/**
 * Emails a reply to the visitor (Resend, FernGrid template), logs it on the
 * enquiry and marks a new enquiry as contacted. Their answer comes back to the
 * team inbox (reply-to), which also gets a copy.
 */
export async function replyToEnquiry(id: string, input: { subject: string; message: string }): Promise<ActionResult<EnquiryReply>> {
  return adminAction("enquiries", async (admin) => {
    if (!UUID.test(id)) return { ok: false, error: "Invalid request." };
    const subject = String(input?.subject ?? "").replace(/\s+/g, " ").trim();
    const message = String(input?.message ?? "").replace(/\r\n/g, "\n").trim();
    if (!subject) return { ok: false, error: "Add a subject." };
    if (subject.length > 200) return { ok: false, error: "Keep the subject under 200 characters." };
    if (message.length < 2) return { ok: false, error: "Write a message." };
    if (message.length > 10_000) return { ok: false, error: "Keep the message under 10,000 characters." };

    const supabase = await serverClient();
    const { data: enquiry, error } = await supabase.from("enquiries").select("email, first_name, message, created_at, status").eq("id", id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!enquiry) return { ok: false, error: "That enquiry no longer exists." };

    const sent = await sendEnquiryReply({
      to: enquiry.email,
      firstName: enquiry.first_name,
      subject,
      message,
      original: { message: enquiry.message, createdAt: enquiry.created_at },
    });
    if (!sent.ok) return { ok: false, error: sent.error };

    const { data: row, error: logError } = await supabase
      .from("enquiry_replies")
      .insert({ enquiry_id: id, sent_by: admin.userId, sent_by_email: admin.email, to_email: enquiry.email, subject, body: message, resend_id: sent.id })
      .select("id, created_at")
      .single();
    // The email is out; a failed log mustn't make the admin send it twice.
    if (logError) console.error("[enquiry reply] sent but not logged for %s:", id, logError.message);
    if (enquiry.status === "new") await supabase.from("enquiries").update({ status: "contacted" }).eq("id", id);

    return {
      ok: true,
      data: { id: row?.id ?? crypto.randomUUID(), subject, body: message, toEmail: enquiry.email, sentByEmail: admin.email, createdAt: row?.created_at ?? new Date().toISOString() },
    };
  });
}

/** Sends the team's notification email again (for enquiries whose first email failed). */
export async function resendEnquiryNotification(id: string): Promise<ActionResult> {
  return adminAction("enquiries", async () => {
    if (!UUID.test(id)) return { ok: false, error: "Invalid request." };
    const supabase = await serverClient();
    const { data: r, error } = await supabase
      .from("enquiries")
      .select("first_name, last_name, email, phone, company, interests, message, source_page, created_at, form_id, answers")
      .eq("id", id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!r) return { ok: false, error: "That enquiry no longer exists." };
    const { ready } = emailConfig();
    if (!ready) return { ok: false, error: "Email isn't set up yet: add RESEND_API_KEY, CONTACT_FROM and CONTACT_TO to the server's environment." };
    const { data: form } = await supabase.from("forms").select("name, notify_to").eq("id", r.form_id).maybeSingle();
    const ok = await sendEnquiryEmail(
      {
        firstName: r.first_name,
        lastName: r.last_name,
        email: r.email,
        phone: r.phone ?? "",
        business: r.company ?? "",
        interests: r.interests ?? [],
        message: r.message ?? "",
        answers: Array.isArray(r.answers) ? r.answers : [],
      },
      { id, sourcePage: r.source_page, createdAt: r.created_at, formId: r.form_id, formName: form?.name ?? "Contact form", notifyTo: form?.notify_to ?? [] },
    );
    if (!ok) return { ok: false, error: "The email service didn't accept it. Check the server log for the reason." };
    await supabase.from("enquiries").update({ email_sent: true }).eq("id", id);
    return { ok: true };
  });
}
