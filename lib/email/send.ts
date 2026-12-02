import "server-only";

/**
 * Sends one email through Resend's API (https://resend.com/docs/api-reference/emails/send-email).
 * Configuration (server-only, in .env.local / Vercel):
 *   RESEND_API_KEY  the Resend API key
 *   CONTACT_FROM    the sender, on a domain verified in Resend, e.g. "FernGrid Energy <website@ferngrid-energy.com>"
 *   CONTACT_TO      the team inbox (comma-separated for several), e.g. help@ferngrid-energy.com
 */

export type SendResult = { ok: true; id: string | null } | { ok: false; error: string; notConfigured?: boolean };

export type Email = {
  to: string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string | string[];
  bcc?: string[];
};

export function emailConfig() {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.CONTACT_FROM?.trim();
  const team = (process.env.CONTACT_TO ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return { key, from, team, ready: !!key && !!from && team.length > 0 };
}

export async function sendEmail(email: Email): Promise<SendResult> {
  const { key, from, ready } = emailConfig();
  if (!ready || !key || !from) {
    return { ok: false, notConfigured: true, error: "Email isn't set up yet: add RESEND_API_KEY, CONTACT_FROM and CONTACT_TO to the server's environment." };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: email.to,
        subject: email.subject,
        html: email.html,
        text: email.text,
        ...(email.replyTo ? { reply_to: email.replyTo } : {}),
        ...(email.bcc?.length ? { bcc: email.bcc } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const body = (await res.json().catch(() => null)) as { id?: string; message?: string; name?: string } | null;
    if (!res.ok) {
      console.error("[email] Resend returned %d: %s", res.status, body?.message ?? body?.name ?? "");
      return { ok: false, error: resendError(res.status, body?.message) };
    }
    return { ok: true, id: body?.id ?? null };
  } catch (err) {
    console.error("[email] sending failed", err);
    return { ok: false, error: "Couldn't reach the email service. Try again in a moment." };
  }
}

/** Resend's errors, in words an admin can act on. */
function resendError(status: number, message = ""): string {
  if (status === 401 || status === 403) {
    if (/domain/i.test(message)) return `The sender's domain isn't verified in Resend yet (${message}).`;
    return "Resend rejected the API key. Check RESEND_API_KEY.";
  }
  if (status === 422) return `Resend couldn't send it: ${message || "invalid email"}.`;
  if (status === 429) return "Too many emails in a short time. Try again in a minute.";
  return `The email service returned an error (${status}). Try again in a moment.`;
}
