import "server-only";
import { serviceClient } from "@/lib/supabase/service";
import { DEFAULT_EMAIL_SETTINGS, normalizeEmailSettings, type EmailSettings } from "./settings";

/**
 * The saved email settings, read with the service role (a visitor's form
 * submission has no admin session). Defaults when the row is missing or the
 * database can't be reached, so an email still goes out.
 */
export async function loadEmailSettings(): Promise<EmailSettings> {
  try {
    const { data, error } = await serviceClient().from("email_settings").select("settings").eq("id", true).maybeSingle();
    if (error) throw new Error(error.message);
    return normalizeEmailSettings(data?.settings);
  } catch (err) {
    console.error("[email settings] using the defaults:", err);
    return DEFAULT_EMAIL_SETTINGS;
  }
}
