import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { withHardcodedInterests } from "@/lib/site/hardcoded-copy";
import { publicClient } from "@/lib/supabase/public";
import { BUILT_IN_CONTACT, CONTACT_FORM_ID, FORMS_TAG, FORM_COLUMNS, FORM_ID_RE, toForm, type FormDef, type FormRow } from "./types";

/**
 * Cached reads of published forms for the website (anonymous client, so RLS
 * only returns published ones). Saving a form in the admin calls
 * updateTag(FORMS_TAG). Errors throw so a failed refresh keeps the last good page.
 */

export async function getPublishedForm(id: string): Promise<FormDef | null> {
  "use cache";
  cacheLife("max");
  cacheTag(FORMS_TAG);
  if (!FORM_ID_RE.test(id)) return null;
  const db = publicClient();
  if (!db) return id === CONTACT_FORM_ID ? BUILT_IN_CONTACT : null;
  const { data, error } = await db.from("forms").select(FORM_COLUMNS).eq("id", id).eq("is_published", true).maybeSingle();
  if (error) throw new Error(`Couldn't load form "${id}": ${error.message}`);
  return data ? toForm(data as FormRow) : null;
}

/** The contact form's options and extra questions; the built-in form if the database has none. */
export async function getContactForm(): Promise<FormDef> {
  try {
    // TEMPORARY: two interest options renamed in code; see lib/site/hardcoded-copy.ts.
    return withHardcodedInterests((await getPublishedForm(CONTACT_FORM_ID)) ?? BUILT_IN_CONTACT);
  } catch (err) {
    console.error("[forms] contact form not loaded, using the built-in one:", err);
    return BUILT_IN_CONTACT;
  }
}

/** Published forms other than the contact form (for /forms/{id}; the sitemap reads its own uncached list). */
export async function listPublishedForms(): Promise<{ id: string; updatedAt?: string }[]> {
  "use cache";
  cacheLife("max");
  cacheTag(FORMS_TAG);
  const db = publicClient();
  if (!db) return [];
  const { data, error } = await db.from("forms").select("id, updated_at").eq("is_published", true).neq("id", CONTACT_FORM_ID).order("sort_order");
  if (error) throw new Error(`Couldn't list forms: ${error.message}`);
  return (data ?? []).map((r) => ({ id: r.id, updatedAt: r.updated_at }));
}
