import "server-only";
import { serverClient } from "@/lib/supabase/server";
import { normalizeEmailSettings, type EmailSettings, type EmailTemplate } from "@/lib/email/settings";
import { FORM_COLUMNS, toForm, type FormDef, type FormRow } from "@/lib/forms/types";
import { requireAdmin } from "./auth";

/** Reply templates, in order (Platinum only; RLS enforces the same). */
export async function listEmailTemplates(): Promise<EmailTemplate[]> {
  const db = await serverClient();
  const { data, error } = await db.from("email_templates").select("id, name, subject, body, sort_order").order("sort_order").order("created_at");
  if (error) throw new Error(`Couldn't load reply templates: ${error.message}`);
  return (data ?? []).map((r) => ({ id: r.id, name: r.name, subject: r.subject, body: r.body, sortOrder: r.sort_order }));
}

export async function loadEmailAdmin(): Promise<{ settings: EmailSettings; templates: EmailTemplate[]; adminEmail: string; envTeam: string[] }> {
  const admin = await requireAdmin("enquiries");
  const db = await serverClient();
  const [{ data, error }, templates] = await Promise.all([db.from("email_settings").select("settings").eq("id", true).maybeSingle(), listEmailTemplates()]);
  if (error) throw new Error(`Couldn't load email settings: ${error.message}`);
  const envTeam = (process.env.CONTACT_TO ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return { settings: normalizeEmailSettings(data?.settings), templates, adminEmail: admin.email, envTeam };
}

/** Every form, published or not, contact form first. */
export async function listForms(): Promise<FormDef[]> {
  const db = await serverClient();
  const { data, error } = await db.from("forms").select(FORM_COLUMNS).order("sort_order").order("created_at");
  if (error) throw new Error(`Couldn't load forms: ${error.message}`);
  return ((data ?? []) as FormRow[]).map(toForm).sort((a, b) => (a.id === "contact" ? -1 : b.id === "contact" ? 1 : 0));
}
