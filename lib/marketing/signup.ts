import "server-only";
import { serviceClient } from "@/lib/supabase/service";
import type { FormSignup } from "@/lib/forms/types";

/**
 * Adds someone who signed up through a form to its list (email_subscribers).
 * Signing up again after unsubscribing is a fresh opt-in, so the unsubscribe
 * is lifted. Failures are logged and never fail the form submission.
 */
export async function recordSignup(
  signup: FormSignup,
  wants: boolean,
  person: { email: string; firstName: string; lastName: string; company: string },
  formId: string,
): Promise<void> {
  if (signup.mode === "off" || !signup.list) return;
  if (signup.mode === "checkbox" && !wants) return;
  try {
    const db = serviceClient();
    const email = person.email.trim().toLowerCase();
    const { data: existing } = await db.from("email_subscribers").select("lists").eq("email", email).maybeSingle();
    const lists = [...new Set([...(existing?.lists ?? []), signup.list])].slice(0, 50);
    const { error } = await db.from("email_subscribers").upsert({
      email,
      first_name: person.firstName.slice(0, 100),
      last_name: person.lastName.slice(0, 100),
      company: person.company.slice(0, 200),
      lists,
      source: "form",
      form_id: formId,
    });
    if (error) throw new Error(error.message);
    await db.from("email_unsubscribes").delete().eq("email", email);
  } catch (err) {
    console.error("[signup] %s not added to %s:", formId, signup.list, err);
  }
}
