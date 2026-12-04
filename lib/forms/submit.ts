"use server";

import { answerText, clean, cleanValues, saveEnquiry } from "@/lib/enquiries/save";
import { recordSignup } from "@/lib/marketing/signup";
import { getPublishedForm } from "./public";
import { CONTACT_FORM_ID, validateValues, type FormDef, type FormErrors, type Values } from "./types";

export type FormSubmitResult = { ok: true } | { ok: false; error: string; fieldErrors?: FormErrors };

/**
 * A submission of a form built in the admin (/forms/{id}). Same path as the
 * contact form: honeypot, validation against the published form, rate limit,
 * save to the inbox, team notification, automatic reply.
 */
export async function submitForm(formId: string, raw: { values?: Values; website?: string; sourcePage?: string; subscribe?: boolean }): Promise<FormSubmitResult> {
  if (clean(raw?.website)) return { ok: true };
  if (typeof formId !== "string" || formId === CONTACT_FORM_ID) return { ok: false, error: "This form isn't available." };

  let found: FormDef | null = null;
  try {
    found = await getPublishedForm(formId);
  } catch (err) {
    console.error("[form] couldn't load %s:", formId, err);
  }
  if (!found) return { ok: false, error: "This form isn't available any more." };
  const form = found;

  const values = cleanValues(
    raw?.values,
    form.fields.map((f) => f.id),
  );
  for (const f of form.fields) if (f.core === "email" && typeof values[f.id] === "string") values[f.id] = (values[f.id] as string).toLowerCase();
  const fieldErrors = validateValues(form.fields, values);
  if (Object.keys(fieldErrors).length) return { ok: false, error: "Please check the highlighted fields.", fieldErrors };

  const core = (c: string) => {
    const f = form.fields.find((x) => x.core === c);
    return f ? values[f.id] : undefined;
  };
  const text = (c: string) => answerText(core(c));
  const interests = core("interests");
  const sourcePage = clean(raw?.sourcePage, 200).startsWith("/") ? clean(raw?.sourcePage, 200) : `/forms/${form.id}`;

  const data = {
    firstName: text("firstName"),
    lastName: text("lastName"),
    email: text("email"),
    phone: text("phone"),
    business: text("business"),
    message: text("message"),
    interests: Array.isArray(interests) ? interests : [],
    answers: form.fields.filter((f) => !f.core).map((f) => ({ label: f.label, value: answerText(values[f.id]) })),
  };
  const res = await saveEnquiry(data, { id: form.id, name: form.name, notifyTo: form.notifyTo }, sourcePage);
  if (res.ok) await recordSignup(form.signup, raw?.subscribe === true, { email: data.email, firstName: data.firstName, lastName: data.lastName, company: data.business }, form.id);
  return res;
}
