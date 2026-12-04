"use server";

import { serverClient } from "@/lib/supabase/server";
import { emailConfig, sendEmail } from "@/lib/email/send";
import { EMAIL_LIMITS, emailSettingsProblems, normalizeEmailSettings, type EmailSettings, type EmailTemplate } from "@/lib/email/settings";
import { autoReplyEmail, enquiryNotification, replyEmail, type EnquiryEmailData } from "@/lib/enquiries/email";
import { adminAction, type ActionResult } from "./auth";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Saves the Emails page: design, team notification and automatic reply. */
export async function saveEmailSettings(raw: EmailSettings): Promise<ActionResult> {
  return adminAction("enquiries", async () => {
    const recipients = Array.isArray(raw?.notification?.recipients) ? raw.notification.recipients.map(String) : [];
    const settings = normalizeEmailSettings(raw);
    const problems = emailSettingsProblems(settings, recipients);
    if (problems.length) return { ok: false, error: problems.join(" ") };
    const db = await serverClient();
    const { error, count } = await db.from("email_settings").update({ settings }, { count: "exact" }).eq("id", true);
    if (error) throw new Error(`Couldn't save: ${error.message}`);
    if (!count) return { ok: false, error: "Not saved: your account can't change email settings." };
    return { ok: true };
  });
}

/** Saves every reply template as shown (order included); removed ones are deleted. Returns the saved list. */
export async function saveEmailTemplates(raw: EmailTemplate[]): Promise<ActionResult<EmailTemplate[]>> {
  return adminAction("enquiries", async () => {
    if (!Array.isArray(raw) || raw.length > 50) return { ok: false, error: "Up to 50 templates." };
    const list = raw.map((t, i) => ({
      id: typeof t?.id === "string" && UUID.test(t.id) ? t.id : undefined,
      name: String(t?.name ?? "").trim().slice(0, EMAIL_LIMITS.templateName),
      subject: String(t?.subject ?? "").replace(/\s+/g, " ").trim().slice(0, EMAIL_LIMITS.subject),
      body: String(t?.body ?? "").replace(/\r\n/g, "\n").trim().slice(0, EMAIL_LIMITS.body),
      sort_order: i,
    }));
    const bad = list.findIndex((t) => !t.name || !t.subject || !t.body);
    if (bad >= 0) return { ok: false, error: `Template ${bad + 1} needs a name, a subject and a message.` };

    const db = await serverClient();
    const { data: existing, error: readError } = await db.from("email_templates").select("id");
    if (readError) throw new Error(readError.message);
    const keep = new Set(list.map((t) => t.id).filter(Boolean));
    const gone = (existing ?? []).map((r) => r.id as string).filter((id) => !keep.has(id));
    if (gone.length) {
      const { error } = await db.from("email_templates").delete().in("id", gone);
      if (error) throw new Error(`Couldn't remove templates: ${error.message}`);
    }
    const old = list.filter((t) => t.id);
    if (old.length) {
      const { error } = await db.from("email_templates").upsert(old);
      if (error) throw new Error(`Couldn't save templates: ${error.message}`);
    }
    const added = list.filter((t) => !t.id).map((t) => ({ name: t.name, subject: t.subject, body: t.body, sort_order: t.sort_order }));
    if (added.length) {
      const { error } = await db.from("email_templates").insert(added);
      if (error) throw new Error(`Couldn't add templates: ${error.message}`);
    }
    const { data, error } = await db.from("email_templates").select("id, name, subject, body, sort_order").order("sort_order").order("created_at");
    if (error) throw new Error(error.message);
    return { ok: true, data: (data ?? []).map((r) => ({ id: r.id, name: r.name, subject: r.subject, body: r.body, sortOrder: r.sort_order })) };
  });
}

export type PreviewKind = "notification" | "autoReply" | "reply";

const SAMPLE: EnquiryEmailData = {
  firstName: "Jordan",
  lastName: "Lee",
  email: "jordan.lee@example.com",
  phone: "+1 555 0100",
  business: "Example Power Co.",
  interests: ["One year license of Fuel and Energy Security Tool (FEST)"],
  message: "We'd like to understand how FEST could help with our Near-Term ERA studies this winter.",
  answers: [],
};
const META = { id: "00000000-0000-0000-0000-000000000000", sourcePage: "/contact", formId: "contact", formName: "Contact form" };

function build(kind: PreviewKind, raw: EmailSettings, reply?: { subject: string; body: string }) {
  const s = normalizeEmailSettings(raw);
  if (kind === "notification") return enquiryNotification(SAMPLE, META, s);
  if (kind === "autoReply") return autoReplyEmail(SAMPLE, META, s);
  const body = (reply?.body ?? "Hi {firstName},\n\nThank you for contacting FernGrid Energy.\n\nBest regards,\nFernGrid Energy").replace(/\{firstName\}/g, SAMPLE.firstName);
  return replyEmail({ subject: reply?.subject ?? "Re: your enquiry", message: body, original: { message: SAMPLE.message, createdAt: new Date().toISOString() } }, s);
}

/** The email as it would look with these (unsaved) settings, filled in with a sample enquiry. */
export async function previewEmail(kind: PreviewKind, settings: EmailSettings, reply?: { subject: string; body: string }): Promise<ActionResult<{ subject: string; html: string }>> {
  return adminAction("enquiries", async () => {
    const e = build(kind, settings, reply);
    return { ok: true, data: { subject: e.subject, html: e.html } };
  });
}

/** Sends the preview to the signed-in admin, so they can see it in a real inbox. */
export async function sendTestEmail(kind: PreviewKind, settings: EmailSettings, reply?: { subject: string; body: string }): Promise<ActionResult<{ to: string }>> {
  return adminAction("enquiries", async (admin) => {
    if (!emailConfig().ready) return { ok: false, error: "Email isn't set up yet: add RESEND_API_KEY, CONTACT_FROM and CONTACT_TO to the server's environment." };
    const e = build(kind, settings, reply);
    const res = await sendEmail({ to: [admin.email], subject: `[Test] ${e.subject}`, html: e.html, text: e.text });
    if (!res.ok) return { ok: false, error: res.error };
    return { ok: true, data: { to: admin.email } };
  });
}
