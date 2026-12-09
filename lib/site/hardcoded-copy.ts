import { CONTACT, HOME } from "@/lib/content";
import type { SiteContent } from "@/lib/admin/site-content";
import type { FormDef } from "@/lib/forms/types";

/**
 * TEMPORARY (SEO copy changes): copy pinned in code over what the admin saved.
 *
 * Home's "Our Software" / "Our Services" text and two of the contact form's
 * "I'm interested in ..." options were saved in the database with the old
 * wording, and saved copy overrides lib/content.ts. Until someone updates them
 * in the admin (Pages → Home, and Forms → Contact), the new wording from
 * lib/content.ts is forced here, so admin edits to these fields don't show on
 * the site.
 *
 * TODO before/after merging: update those fields in the admin, then set
 * HARDCODE_SEO_COPY to false (or delete this file and its two call sites:
 * lib/site/content.ts and lib/forms/public.ts) so the database drives them again.
 */
export const HARDCODE_SEO_COPY = false;

/** Forces Home's Our Software / Our Services title, paragraph and highlights to the code copy. */
export function withHardcodedHome(content: SiteContent): SiteContent {
  if (!HARDCODE_SEO_COPY) return content;
  return {
    ...content,
    home: {
      ...content.home,
      ourSoftware: {
        ...content.home.ourSoftware,
        title: HOME.ourSoftware.title,
        body: HOME.ourSoftware.body,
        highlights: [...HOME.ourSoftware.highlights],
      },
      ourServices: {
        ...content.home.ourServices,
        title: HOME.ourServices.title,
        body: HOME.ourServices.body,
      },
    },
  };
}

/** Old option label in the database → new label from lib/content.ts. */
const INTEREST_RENAMES: Record<string, string> = {
  "Assistance developing initial NERC BAL-007-1 Near Term ERA assumptions": CONTACT.form.interests[2],
  "FernGrid Energy run NERC BAL 007-1 Near Term ERAs": CONTACT.form.interests[3],
};

/** Renames the contact form's two old interest options; every other option and its order stay as saved. */
export function withHardcodedInterests(form: FormDef): FormDef {
  if (!HARDCODE_SEO_COPY) return form;
  return {
    ...form,
    fields: form.fields.map((f) =>
      f.core === "interests" && f.options ? { ...f, options: f.options.map((o) => INTEREST_RENAMES[o] ?? o) } : f,
    ),
  };
}
