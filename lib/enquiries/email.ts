import "server-only";
import { SITE } from "@/lib/content";
import { detailsTable, quoteBlock, renderEmail, textToParagraphs } from "@/lib/email/layout";
import { emailConfig, sendEmail, type SendResult } from "@/lib/email/send";
import { fillPlaceholders, notificationSubject, type EmailSettings } from "@/lib/email/settings";
import { loadEmailSettings } from "@/lib/email/settings-server";
import type { EnquiryInput } from "./validate";

/** A saved submission: the contact columns plus answers to a form's other questions. */
export type EnquiryEmailData = EnquiryInput & { answers: { label: string; value: string }[] };
export type EnquiryMeta = { id: string; sourcePage: string | null; createdAt?: string; formName: string; formId: string; notifyTo?: string[] };

/** Where the admin panel lives, for the "Open in admin" button (ADMIN_URL, else the site's address). */
function adminUrl(path: string) {
  const base = (process.env.ADMIN_URL?.trim() || SITE.url).replace(/\/+$/, "");
  return `${base}${path}`;
}

/** Dates in emails use EMAIL_TIMEZONE (an IANA name such as "America/New_York"), else UTC. */
function dateTime(iso: string) {
  const fmt = (timeZone: string) =>
    new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone, timeZoneName: "short" });
  try {
    return fmt(process.env.EMAIL_TIMEZONE?.trim() || "UTC");
  } catch {
    return fmt("UTC");
  }
}

const fillFor = (e: EnquiryEmailData, meta: Pick<EnquiryMeta, "formName">) => ({
  firstName: e.firstName,
  lastName: e.lastName,
  company: e.business || null,
  email: e.email,
  form: meta.formName,
});

/** What the visitor sent, as label/value rows. */
function submittedRows(e: EnquiryEmailData): [string, string][] {
  const rows: [string, string][] = [
    ["Name", `${e.firstName} ${e.lastName}`.trim()],
    ["Email", e.email],
  ];
  if (e.phone) rows.push(["Phone", e.phone]);
  if (e.business) rows.push(["Business", e.business]);
  if (e.interests.length) rows.push(["Interested in", e.interests.join("\n")]);
  for (const a of e.answers) rows.push([a.label, a.value || "Not given"]);
  return rows;
}

/** Team addresses: the form's own, else the Emails page's, else CONTACT_TO. */
function teamFor(settings: EmailSettings, meta: Pick<EnquiryMeta, "notifyTo">) {
  if (meta.notifyTo?.length) return meta.notifyTo;
  if (settings.notification.recipients.length) return settings.notification.recipients;
  return emailConfig().team;
}

/**
 * Emails a new enquiry to the team in the FernGrid template. Reply-to is the
 * visitor, so answering the email reaches them directly. Returns false (and
 * logs) when email isn't set up or the send fails; the enquiry is saved either way.
 */
export async function sendEnquiryEmail(e: EnquiryEmailData, meta: EnquiryMeta, settings?: EmailSettings): Promise<boolean> {
  const s = settings ?? (await loadEmailSettings());
  const { ready } = emailConfig();
  const team = teamFor(s, meta);
  if (!ready || !team.length) {
    console.warn("[enquiry email] RESEND_API_KEY, CONTACT_FROM or CONTACT_TO is not set; enquiry %s saved without an email.", meta.id);
    return false;
  }
  const res = await sendEmail({ to: team, replyTo: e.email, ...enquiryNotification(e, meta, s) });
  if (!res.ok) console.error("[enquiry email] enquiry %s: %s", meta.id, res.error);
  return res.ok;
}

/** The team's "new enquiry" email. */
export function enquiryNotification(e: EnquiryEmailData, meta: EnquiryMeta, s: EmailSettings) {
  const name = `${e.firstName} ${e.lastName}`.trim();
  const rows = submittedRows(e);
  rows.push(["Received", dateTime(meta.createdAt ?? new Date().toISOString())]);
  rows.push(["Form", meta.formName]);
  rows.push(["Sent from", meta.sourcePage || (meta.formId === "contact" ? "/contact" : `/forms/${meta.formId}`)]);
  const open = adminUrl(`/admin/enquiries?enquiry=${meta.id}`);
  const html = renderEmail(
    {
      preheader: `${name}${e.business ? ` (${e.business})` : ""}: ${e.message?.slice(0, 120) || e.interests.join(", ") || meta.formName}`,
      eyebrow: meta.formId === "contact" ? "Website enquiry" : meta.formName,
      heading: `New enquiry from ${name}`,
      bodyHtml: detailsTable(rows) + (e.message ? quoteBlock("Message", e.message, s.design.accent) : ""),
      buttons: [
        { label: `Reply to ${e.firstName}`, href: `mailto:${e.email}?subject=${encodeURIComponent(`Re: your enquiry to ${SITE.shortName}`)}` },
        { label: "Open in admin", href: open, secondary: true },
      ],
      footnote: `Sent by the ${meta.formName.toLowerCase()} on ${SITE.url.replace(/^https?:\/\//, "")}. Replying to this email answers ${e.firstName} directly.`,
    },
    s.design,
  );
  const text = [
    `New enquiry from ${name}`,
    "",
    ...rows.map(([k, v]) => `${k}: ${v.replace(/\n/g, ", ")}`),
    "",
    e.message ? `Message:\n${e.message}\n` : "",
    `Open in admin: ${open}`,
    `Reply to this email to answer ${e.firstName} directly.`,
  ].join("\n");
  return { subject: notificationSubject(s.notification.subject, fillFor(e, meta)), html, text };
}

/** The automatic "we've got your message" email to the visitor (when switched on). */
export async function sendAutoReply(e: EnquiryEmailData, meta: EnquiryMeta, settings?: EmailSettings): Promise<void> {
  const s = settings ?? (await loadEmailSettings());
  if (!s.autoReply.enabled || !emailConfig().ready) return;
  const res = await sendEmail({ to: [e.email], replyTo: teamFor(s, meta), ...autoReplyEmail(e, meta, s) });
  if (!res.ok) console.error("[auto-reply] enquiry %s: %s", meta.id, res.error);
}

export function autoReplyEmail(e: EnquiryEmailData, meta: EnquiryMeta, s: EmailSettings) {
  const f = fillFor(e, meta);
  const body = fillPlaceholders(s.autoReply.body, f);
  const copy = s.autoReply.includeCopy;
  const rows = submittedRows(e);
  const html = renderEmail(
    {
      preheader: body.replace(/\s+/g, " ").slice(0, 140),
      bodyHtml:
        textToParagraphs(body) +
        (copy ? `<div style="height:8px"></div>${detailsTable(rows)}${e.message ? quoteBlock("Your message", e.message, s.design.accent) : ""}` : ""),
      footnote: `You're receiving this because you contacted ${SITE.shortName} through our website. Reply to this email to reach our team.`,
    },
    s.design,
  );
  const text = `${body}\n\n${copy ? `${rows.map(([k, v]) => `${k}: ${v.replace(/\n/g, ", ")}`).join("\n")}\n${e.message ? `\nYour message:\n${e.message}\n` : ""}\n` : ""}${SITE.name} · ${SITE.url} · ${SITE.email}`;
  return { subject: fillPlaceholders(s.autoReply.subject, f), html, text };
}

/**
 * A reply from the admin panel to the visitor, in the same template. The
 * visitor's answer goes to the team inbox (reply-to), and the team gets a copy (bcc).
 */
export async function sendEnquiryReply(r: {
  to: string;
  firstName: string;
  subject: string;
  message: string;
  original: { message: string | null; createdAt: string };
}): Promise<SendResult> {
  const s = await loadEmailSettings();
  const team = s.notification.recipients.length ? s.notification.recipients : emailConfig().team;
  return sendEmail({ to: [r.to], replyTo: team, bcc: team, ...replyEmail(r, s) });
}

export function replyEmail(r: { subject: string; message: string; original: { message: string | null; createdAt: string } }, s: EmailSettings) {
  const html = renderEmail(
    {
      preheader: r.message.replace(/\s+/g, " ").slice(0, 140),
      bodyHtml:
        textToParagraphs(r.message) +
        (r.original.message ? `<div style="height:16px"></div>${quoteBlock(`Your message · ${dateTime(r.original.createdAt)}`, r.original.message, s.design.accent)}` : ""),
      footnote: `You're receiving this because you contacted ${SITE.shortName} through our website. Reply to this email to continue the conversation.`,
    },
    s.design,
  );
  const text = `${r.message.trim()}\n\n${r.original.message ? `---\nYour message (${dateTime(r.original.createdAt)}):\n${r.original.message}\n\n` : ""}${SITE.name} · ${SITE.url} · ${SITE.email}`;
  return { subject: r.subject, html, text };
}
