/**
 * Email settings edited on the admin's Emails page (one row in
 * public.email_settings). Shared by the server (sending) and the admin UI.
 * Anything missing or invalid falls back to DEFAULT_EMAIL_SETTINGS.
 */

export type EmailDesign = {
  /** Accent colour: the line under the header, the brand word, quote bars. */
  accent: string;
  /** Header colour (background). */
  header: string;
  /** Header text. "FernGrid Energy" shows "Grid" in the accent colour. */
  brandName: string;
  /** An extra line in the small print under every email (optional). */
  footerNote: string;
};

export type EmailSettings = {
  design: EmailDesign;
  notification: {
    /** Team inbox(es). Empty: CONTACT_TO from the server's environment. */
    recipients: string[];
    /** Placeholders: {name} {firstName} {lastName} {company} {email} {form} */
    subject: string;
  };
  autoReply: {
    enabled: boolean;
    subject: string;
    /** Placeholders: {firstName} {lastName} {name} {company} {form} */
    body: string;
    /** Include a copy of what they sent under the message. */
    includeCopy: boolean;
  };
};

export const DEFAULT_EMAIL_SETTINGS: EmailSettings = {
  design: { accent: "#87a96b", header: "#12160a", brandName: "FernGrid Energy", footerNote: "" },
  notification: { recipients: [], subject: "New enquiry: {name}{company}" },
  autoReply: {
    enabled: false,
    subject: "We've received your message",
    body: "Hi {firstName},\n\nThank you for contacting FernGrid Energy. Your message has reached our team, and we'll reply within one business day.\n\nBest regards,\nFernGrid Energy",
    includeCopy: true,
  },
};

export const EMAIL_LIMITS = { subject: 200, body: 10_000, brandName: 60, footerNote: 300, recipients: 10, templateName: 80 } as const;

export const PLACEHOLDERS = ["{firstName}", "{lastName}", "{name}", "{company}", "{email}", "{form}"] as const;

const HEX = /^#[0-9a-f]{6}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const str = (v: unknown, max: number, fallback: string) => (typeof v === "string" ? v.slice(0, max) : fallback);

/** Settings from the database (or a draft from the admin), with defaults filled in and bad values dropped. */
export function normalizeEmailSettings(raw: unknown): EmailSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<keyof EmailSettings, Record<string, unknown>>>;
  const D = DEFAULT_EMAIL_SETTINGS;
  const d = r.design ?? {};
  const n = r.notification ?? {};
  const a = r.autoReply ?? {};
  return {
    design: {
      accent: typeof d.accent === "string" && HEX.test(d.accent) ? d.accent : D.design.accent,
      header: typeof d.header === "string" && HEX.test(d.header) ? d.header : D.design.header,
      brandName: str(d.brandName, EMAIL_LIMITS.brandName, D.design.brandName).trim() || D.design.brandName,
      footerNote: str(d.footerNote, EMAIL_LIMITS.footerNote, D.design.footerNote).trim(),
    },
    notification: {
      recipients: (Array.isArray(n.recipients) ? n.recipients : [])
        .filter((x): x is string => typeof x === "string")
        .map((x) => x.trim().toLowerCase())
        .filter((x) => EMAIL.test(x))
        .slice(0, EMAIL_LIMITS.recipients),
      subject: str(n.subject, EMAIL_LIMITS.subject, D.notification.subject).trim() || D.notification.subject,
    },
    autoReply: {
      enabled: a.enabled === true,
      subject: str(a.subject, EMAIL_LIMITS.subject, D.autoReply.subject).trim() || D.autoReply.subject,
      body: str(a.body, EMAIL_LIMITS.body, D.autoReply.body).trim() || D.autoReply.body,
      includeCopy: a.includeCopy !== false,
    },
  };
}

/** Problems that stop the settings from being saved. */
export function emailSettingsProblems(s: EmailSettings, rawRecipients: string[]): string[] {
  const p: string[] = [];
  for (const x of rawRecipients) if (x.trim() && !EMAIL.test(x.trim())) p.push(`"${x.trim()}" isn't an email address.`);
  if (rawRecipients.filter((x) => x.trim()).length > EMAIL_LIMITS.recipients) p.push(`Up to ${EMAIL_LIMITS.recipients} team addresses.`);
  if (s.autoReply.enabled && !s.autoReply.body.trim()) p.push("Write the automatic reply.");
  return p;
}

export type Fill = { firstName?: string; lastName?: string; company?: string | null; email?: string; form?: string };

/** Replaces {firstName} etc. Unknown placeholders are left as they are. */
export function fillPlaceholders(text: string, f: Fill): string {
  const name = `${f.firstName ?? ""} ${f.lastName ?? ""}`.trim();
  const map: Record<string, string> = {
    firstName: f.firstName ?? "",
    lastName: f.lastName ?? "",
    name,
    company: f.company ?? "",
    email: f.email ?? "",
    form: f.form ?? "",
  };
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in map ? map[k] : m));
}

/** The notification subject: "{company}" becomes " (Company)" so it reads well when empty. */
export function notificationSubject(template: string, f: Fill): string {
  return fillPlaceholders(template.replace(/\{company\}/g, f.company ? ` (${f.company})` : ""), f).replace(/\s+/g, " ").trim();
}

/* ---- reply templates ------------------------------------------------------ */

export type EmailTemplate = { id: string; name: string; subject: string; body: string; sortOrder: number };
