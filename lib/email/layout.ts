import "server-only";
import { SITE } from "@/lib/content";
import { DEFAULT_EMAIL_SETTINGS, type EmailDesign } from "./settings";

/**
 * FernGrid's email template: one layout for every email the site sends (the
 * enquiry notification to the team, replies from the admin panel, the
 * automatic reply). Colours, header text and an extra footer line come from
 * the admin's Emails page (EmailDesign). Built from
 * tables with inline styles, which is what Gmail, Outlook and Apple Mail
 * render reliably. Every piece of text passed in is escaped here.
 */

const C = {
  carbon: "#12160a",
  ink: "#1f241b",
  fern: "#87a96b",
  fernDeep: "#4a6438",
  paper: "#f8f9f7",
  paperWarm: "#eef0ea",
  muted: "#6b7160",
  line: "#dfe3d8",
};
const FONT = "Inter, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Plain text → paragraphs (blank lines) with line breaks kept. */
export function textToParagraphs(text: string, style = `margin:0 0 16px;font-size:15px;line-height:1.6;color:${C.ink}`): string {
  return text
    .trim()
    .split(/\n{2,}/)
    .map((p) => `<p style="${style}">${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

export type EmailButton = { label: string; href: string; secondary?: boolean };

export type EmailContent = {
  /** Shown as the inbox preview line. */
  preheader: string;
  /** Small label above the heading, e.g. "Website enquiry". */
  eyebrow?: string;
  heading?: string;
  /** Trusted HTML for the body (build it with escapeHtml / textToParagraphs / detailsTable). */
  bodyHtml: string;
  buttons?: EmailButton[];
  /** Small print under the card. */
  footnote?: string;
  /** Bulk email: an "Unsubscribe" link in the small print. */
  unsubscribeUrl?: string;
};

/** A label/value table (enquiry details). Values may contain line breaks. */
export function detailsTable(rows: [string, string][]): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 8px">${rows
    .map(
      ([k, v], i) =>
        `<tr><td style="padding:10px 16px 10px 0;vertical-align:top;width:132px;font-size:13px;color:${C.muted};white-space:nowrap;${i ? `border-top:1px solid ${C.line};` : ""}">${escapeHtml(k)}</td><td style="padding:10px 0;vertical-align:top;font-size:15px;line-height:1.5;color:${C.ink};${i ? `border-top:1px solid ${C.line};` : ""}">${escapeHtml(v).replace(/\n/g, "<br>")}</td></tr>`,
    )
    .join("")}</table>`;
}

/** A quoted block (the visitor's message, or the original enquiry under a reply). */
export function quoteBlock(label: string, text: string, accent: string = DEFAULT_EMAIL_SETTINGS.design.accent): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:8px 0 0"><tr><td style="border-left:3px solid ${accent};background:${C.paperWarm};padding:14px 18px;border-radius:0 8px 8px 0">
<p style="margin:0 0 6px;font-size:12px;letter-spacing:0.06em;text-transform:uppercase;color:${C.muted}">${escapeHtml(label)}</p>
${textToParagraphs(text, `margin:0 0 10px;font-size:14px;line-height:1.6;color:${C.ink}`)}
</td></tr></table>`;
}

function button(b: EmailButton, dark: string): string {
  const bg = b.secondary ? "#ffffff" : dark;
  const fg = b.secondary ? dark : "#ffffff";
  const border = b.secondary ? C.line : dark;
  return `<td style="padding:0 8px 8px 0"><a href="${escapeHtml(b.href)}" style="display:inline-block;background:${bg};color:${fg};border:1px solid ${border};border-radius:999px;padding:11px 20px;font-size:14px;font-weight:600;text-decoration:none;font-family:${FONT}">${escapeHtml(b.label)}</a></td>`;
}

/** The header text; FernGrid's own name keeps "Grid" in the accent colour. */
function brand(name: string, accent: string) {
  const m = /^Fern(Grid)(.*)$/.exec(name);
  return m ? `Fern<span style="color:${accent}">Grid</span>${escapeHtml(m[2])}` : escapeHtml(name);
}

/** The full HTML document for an email. */
export function renderEmail(c: EmailContent, design: EmailDesign = DEFAULT_EMAIL_SETTINGS.design): string {
  const year = new Date().getFullYear();
  const { accent, header } = design;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(c.heading ?? c.preheader)}</title>
</head>
<body style="margin:0;padding:0;background:${C.paper};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${escapeHtml(c.preheader)}&#8203;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.paper};border-collapse:collapse">
<tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;border-collapse:collapse;font-family:${FONT}">

<tr><td style="background:${header};border-radius:16px 16px 0 0;padding:22px 32px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr>
<td style="font-size:18px;font-weight:600;letter-spacing:0.02em;color:#ffffff">${brand(design.brandName, accent)}</td>
<td align="right" style="font-size:12px;color:${accent};letter-spacing:0.08em;text-transform:uppercase">${escapeHtml(c.eyebrow ?? "")}</td>
</tr></table>
</td></tr>
<tr><td style="height:4px;background:${accent};line-height:4px;font-size:0">&nbsp;</td></tr>

<tr><td style="background:#ffffff;border:1px solid ${C.line};border-top:0;border-radius:0 0 16px 16px;padding:32px">
${c.heading ? `<h1 style="margin:0 0 20px;font-size:22px;line-height:1.3;font-weight:600;color:${header}">${escapeHtml(c.heading)}</h1>` : ""}
${c.bodyHtml}
${c.buttons?.length ? `<table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:24px 0 0"><tr>${c.buttons.map((b) => button(b, header)).join("")}</tr></table>` : ""}
</td></tr>

<tr><td style="padding:20px 32px 0;font-size:12px;line-height:1.6;color:${C.muted};text-align:center">
${c.footnote ? `${escapeHtml(c.footnote)}<br>` : ""}
${design.footerNote ? `${escapeHtml(design.footerNote).replace(/\n/g, "<br>")}<br>` : ""}
${escapeHtml(SITE.name)} · <a href="${escapeHtml(SITE.url)}" style="color:${C.fernDeep};text-decoration:none">${escapeHtml(SITE.url.replace(/^https?:\/\//, ""))}</a> · <a href="mailto:${escapeHtml(SITE.email)}" style="color:${C.fernDeep};text-decoration:none">${escapeHtml(SITE.email)}</a><br>
© ${year} ${escapeHtml(SITE.shortName)}${c.unsubscribeUrl ? ` · <a href="${escapeHtml(c.unsubscribeUrl)}" style="color:${C.muted};text-decoration:underline">Unsubscribe</a>` : ""}
</td></tr>

</table>
</td></tr>
</table>
</body>
</html>`;
}
