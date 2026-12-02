import "server-only";
import { SITE } from "@/lib/content";
import { detailsTable, quoteBlock, renderEmail, textToParagraphs } from "@/lib/email/layout";
import { emailConfig, sendEmail, type SendResult } from "@/lib/email/send";
import type { EnquiryInput } from "./validate";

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

/**
 * Emails a new enquiry to the team inbox (CONTACT_TO), in the FernGrid
 * template. Reply-to is the visitor, so answering the email reaches them
 * directly. Returns false (and logs) when email isn't set up or the send
 * fails; the enquiry is already saved either way.
 */
export async function sendEnquiryEmail(e: EnquiryInput, meta: { id: string; sourcePage: string | null; createdAt?: string }): Promise<boolean> {
  const { team, ready } = emailConfig();
  if (!ready) {
    console.warn("[enquiry email] RESEND_API_KEY, CONTACT_FROM or CONTACT_TO is not set; enquiry %s saved without an email.", meta.id);
    return false;
  }
  const res = await sendEmail({ to: team, replyTo: e.email, ...enquiryNotification(e, meta) });
  if (!res.ok) console.error("[enquiry email] enquiry %s: %s", meta.id, res.error);
  return res.ok;
}

/** The team's "new enquiry" email. */
export function enquiryNotification(e: EnquiryInput, meta: { id: string; sourcePage: string | null; createdAt?: string }) {
  const name = `${e.firstName} ${e.lastName}`.trim();
  const rows: [string, string][] = [
    ["Name", name],
    ["Email", e.email],
    ["Phone", e.phone || "Not given"],
    ["Business", e.business || "Not given"],
    ["Interested in", e.interests.join("\n")],
    ["Received", dateTime(meta.createdAt ?? new Date().toISOString())],
    ["Sent from", meta.sourcePage || "/contact"],
  ];
  const html = renderEmail({
    preheader: `${name}${e.business ? ` (${e.business})` : ""}: ${e.message?.slice(0, 120) || e.interests.join(", ")}`,
    eyebrow: "Website enquiry",
    heading: `New enquiry from ${name}`,
    bodyHtml: detailsTable(rows) + (e.message ? quoteBlock("Message", e.message) : ""),
    buttons: [
      { label: `Reply to ${e.firstName}`, href: `mailto:${e.email}?subject=${encodeURIComponent(`Re: your enquiry to ${SITE.shortName}`)}` },
      { label: "Open in admin", href: adminUrl(`/admin/enquiries?enquiry=${meta.id}`), secondary: true },
    ],
    footnote: `Sent by the contact form on ${SITE.url.replace(/^https?:\/\//, "")}. Replying to this email answers ${e.firstName} directly.`,
  });
  const text = [
    `New enquiry from ${name}`,
    "",
    ...rows.map(([k, v]) => `${k}: ${v.replace(/\n/g, ", ")}`),
    "",
    e.message ? `Message:\n${e.message}\n` : "",
    `Open in admin: ${adminUrl(`/admin/enquiries?enquiry=${meta.id}`)}`,
    `Reply to this email to answer ${e.firstName} directly.`,
  ].join("\n");
  return { subject: `New enquiry: ${name}${e.business ? ` (${e.business})` : ""}`, html, text };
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
  const { team } = emailConfig();
  const html = renderEmail({
    preheader: r.message.replace(/\s+/g, " ").slice(0, 140),
    bodyHtml:
      textToParagraphs(r.message) +
      (r.original.message ? `<div style="height:16px"></div>${quoteBlock(`Your message · ${dateTime(r.original.createdAt)}`, r.original.message)}` : ""),
    footnote: `You're receiving this because you contacted ${SITE.shortName} through our website. Reply to this email to continue the conversation.`,
  });
  const text = `${r.message.trim()}\n\n${r.original.message ? `---\nYour message (${dateTime(r.original.createdAt)}):\n${r.original.message}\n\n` : ""}${SITE.name} · ${SITE.url} · ${SITE.email}`;
  return sendEmail({ to: [r.to], subject: r.subject, html, text, replyTo: team, bcc: team });
}
