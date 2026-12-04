"use server";

import { getContactForm } from "@/lib/forms/public";
import { extraFields, interestOptions, validateValues, type Values } from "@/lib/forms/types";
import { recordSignup } from "@/lib/marketing/signup";
import { answerText, clean, cleanValues, saveEnquiry } from "./save";
import { validateEnquiry, type EnquiryInput, type FieldErrors } from "./validate";

export type SubmitResult = { ok: true } | { ok: false; error: string; fieldErrors?: FieldErrors; extraErrors?: Record<string, string> };

/**
 * Contact form submission. Validates (interest options and extra questions
 * come from the Forms page), drops bots (honeypot), rate-limits per IP, saves
 * the enquiry, then emails it. Success is returned only once the enquiry is
 * saved; a failed email is logged and doesn't fail the submission.
 */
export async function submitEnquiry(raw: EnquiryInput & { website?: string; sourcePage?: string; extra?: Values; subscribe?: boolean }): Promise<SubmitResult> {
  // Honeypot: a field people never see. Pretend it worked so bots don't adapt.
  if (clean(raw?.website)) return { ok: true };

  const form = await getContactForm();
  const input: EnquiryInput = {
    firstName: clean(raw?.firstName),
    lastName: clean(raw?.lastName),
    email: clean(raw?.email).toLowerCase(),
    phone: clean(raw?.phone),
    business: clean(raw?.business),
    message: clean(raw?.message),
    interests: Array.isArray(raw?.interests) ? [...new Set(raw.interests.map((i) => clean(i, 300)))].slice(0, 50) : [],
  };
  const extras = extraFields(form);
  const extra = cleanValues(raw?.extra, extras.map((f) => f.id));
  const fieldErrors = validateEnquiry(input, interestOptions(form));
  const extraErrors = validateValues(extras, extra);
  if (Object.keys(fieldErrors).length || Object.keys(extraErrors).length) {
    return { ok: false, error: "Please check the highlighted fields.", fieldErrors, extraErrors };
  }
  const sourcePage = clean(raw?.sourcePage, 200).startsWith("/") ? clean(raw?.sourcePage, 200) : null;
  const answers = extras.map((f) => ({ label: f.label, value: answerText(extra[f.id]) }));

  const res = await saveEnquiry({ ...input, answers }, { id: form.id, name: form.name, notifyTo: form.notifyTo }, sourcePage);
  if (res.ok) await recordSignup(form.signup, raw?.subscribe === true, { email: input.email, firstName: input.firstName, lastName: input.lastName, company: input.business }, form.id);
  return res;
}
