import { CONTACT } from "@/lib/content";

/**
 * Forms built in the admin panel. The contact form (/contact) keeps its own
 * design; its interest options and extra questions come from here. New forms
 * are shown at /forms/{id}. Every submission lands in the enquiry inbox.
 */

export const FIELD_TYPES = ["text", "email", "phone", "textarea", "select", "radio", "checkboxes", "date", "number"] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

export const FIELD_TYPE_LABEL: Record<FieldType, string> = {
  text: "Short answer",
  email: "Email",
  phone: "Phone",
  textarea: "Long answer",
  select: "Dropdown",
  radio: "One choice",
  checkboxes: "Several choices",
  date: "Date",
  number: "Number",
};

export const hasOptions = (t: FieldType) => t === "select" || t === "radio" || t === "checkboxes";

/** Fields saved in the enquiry's own columns. Everything else goes to `answers`. */
export const CORE_FIELDS = ["firstName", "lastName", "email", "phone", "business", "message", "interests"] as const;
export type CoreField = (typeof CORE_FIELDS)[number];
/** Every form asks for these, so each enquiry has a name and an address to reply to. */
export const REQUIRED_CORE: readonly CoreField[] = ["firstName", "lastName", "email"];

export type FormField = {
  id: string;
  type: FieldType;
  label: string;
  required: boolean;
  core?: CoreField;
  options?: string[];
  placeholder?: string;
  help?: string;
  /** Half width sits next to the following half-width field on wide screens. */
  half?: boolean;
};

/**
 * Mailing-list sign-up: "off"; "checkbox" (a "keep me updated" box people can
 * tick); "always" (a campaign sign-up form: everyone who sends it joins).
 * Members of `list` can be picked out in Sales → Marketing → Bulk email.
 */
export type FormSignup = { mode: "off" | "checkbox" | "always"; list: string; label: string };
export const DEFAULT_SIGNUP_LABEL = "Keep me updated with news and events from FernGrid Energy";
export const SIGNUP_OFF: FormSignup = { mode: "off", list: "", label: "" };

export function normalizeSignup(raw: unknown): FormSignup {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const mode = r.mode === "checkbox" || r.mode === "always" ? r.mode : "off";
  const list = typeof r.list === "string" ? r.list.replace(/\s+/g, " ").trim().slice(0, 60) : "";
  const label = typeof r.label === "string" ? r.label.trim().slice(0, 200) : "";
  return { mode, list, label };
}

export type FormDef = {
  id: string;
  name: string;
  heading: string;
  intro: string;
  fields: FormField[];
  submitLabel: string;
  successMessage: string;
  notifyTo: string[];
  signup: FormSignup;
  isPublished: boolean;
  sortOrder: number;
  updatedAt?: string;
};

export type FormRow = {
  id: string;
  name: string;
  heading: string;
  intro: string;
  fields: FormField[];
  submit_label: string;
  success_message: string;
  notify_to: string[];
  signup: unknown;
  is_published: boolean;
  sort_order: number;
  updated_at?: string;
};

export const FORM_COLUMNS = "id, name, heading, intro, fields, submit_label, success_message, notify_to, signup, is_published, sort_order, updated_at";

export const toForm = (r: FormRow): FormDef => ({
  id: r.id,
  name: r.name,
  heading: r.heading ?? "",
  intro: r.intro ?? "",
  fields: Array.isArray(r.fields) ? r.fields : [],
  submitLabel: r.submit_label,
  successMessage: r.success_message ?? "",
  notifyTo: r.notify_to ?? [],
  signup: normalizeSignup(r.signup),
  isPublished: r.is_published,
  sortOrder: r.sort_order,
  updatedAt: r.updated_at,
});

export const toFormRow = (f: FormDef) => ({
  id: f.id,
  name: f.name,
  heading: f.heading,
  intro: f.intro,
  fields: f.fields,
  submit_label: f.submitLabel,
  success_message: f.successMessage,
  notify_to: f.notifyTo,
  signup: normalizeSignup(f.signup),
  is_published: f.isPublished,
  sort_order: f.sortOrder,
});

export const CONTACT_FORM_ID = "contact";
export const FORM_ID_RE = /^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/;
export const FORMS_TAG = "forms";

export const FORM_LIMITS = { fields: 40, options: 50, label: 200, option: 300, help: 300, placeholder: 120, answer: 5000 } as const;

/** The contact form as built into the site, used until the database answers. */
export const BUILT_IN_CONTACT: FormDef = {
  id: CONTACT_FORM_ID,
  name: "Contact form",
  heading: CONTACT.form.heading,
  intro: "",
  fields: [
    { id: "firstName", core: "firstName", type: "text", label: CONTACT.form.fields.firstName, required: true },
    { id: "lastName", core: "lastName", type: "text", label: CONTACT.form.fields.lastName, required: true },
    { id: "email", core: "email", type: "email", label: CONTACT.form.fields.email, required: true },
    { id: "phone", core: "phone", type: "phone", label: CONTACT.form.fields.phone, required: false },
    { id: "business", core: "business", type: "text", label: CONTACT.form.fields.business, required: false },
    { id: "interests", core: "interests", type: "checkboxes", label: CONTACT.form.interestsLabel, required: true, options: [...CONTACT.form.interests] },
    { id: "message", core: "message", type: "textarea", label: CONTACT.form.fields.message, required: false },
  ],
  submitLabel: CONTACT.form.submit,
  successMessage: "",
  notifyTo: [],
  signup: SIGNUP_OFF,
  isPublished: true,
  sortOrder: 0,
};

/** A starting point for a new form: name, email, and a message. */
export function blankForm(id: string, name: string): FormDef {
  return {
    id,
    name,
    heading: name,
    intro: "",
    fields: [
      { id: "firstName", core: "firstName", type: "text", label: "First name", required: true, half: true },
      { id: "lastName", core: "lastName", type: "text", label: "Last name", required: true, half: true },
      { id: "email", core: "email", type: "email", label: "Email", required: true, half: true },
      { id: "phone", core: "phone", type: "phone", label: "Phone", required: false, half: true },
      { id: "message", core: "message", type: "textarea", label: "Message", required: false },
    ],
    submitLabel: "Submit",
    successMessage: "Thank you. Your message has reached our team, and we'll be in touch soon.",
    notifyTo: [],
    signup: SIGNUP_OFF,
    isPublished: false,
    sortOrder: 0,
  };
}

/** The interest options the contact form offers. */
export const interestOptions = (f: FormDef) => f.fields.find((x) => x.core === "interests")?.options ?? [];
/** Questions without a column of their own (answers). */
export const extraFields = (f: FormDef) => f.fields.filter((x) => !x.core);

/* ---- validation (shared by the browser and the server) -------------------- */

export type Values = Record<string, string | string[]>;
export type FormErrors = Record<string, string>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CORE_MAX: Record<CoreField, number> = { firstName: 100, lastName: 100, email: 254, phone: 40, business: 200, message: 5000, interests: 20 };

export const maxLength = (f: FormField) => (f.core ? CORE_MAX[f.core] : f.type === "textarea" ? FORM_LIMITS.answer : 500);

/** Checks one form's answers. Keys are field ids; choices must be options the form offers. */
export function validateValues(fields: FormField[], values: Values): FormErrors {
  const errors: FormErrors = {};
  for (const f of fields) {
    const v = values[f.id];
    if (f.type === "checkboxes") {
      const list = Array.isArray(v) ? v : [];
      if (f.required && list.length === 0) errors[f.id] = "Please choose at least one option.";
      else if (list.some((x) => !(f.options ?? []).includes(x))) errors[f.id] = "Please choose from the options shown.";
      continue;
    }
    const s = typeof v === "string" ? v.trim() : "";
    if (!s) {
      if (f.required) errors[f.id] = hasOptions(f.type) ? "Please choose an option." : "Please fill in this field.";
      continue;
    }
    if (s.length > maxLength(f)) errors[f.id] = `Please keep this under ${maxLength(f)} characters.`;
    else if (f.type === "email" && !EMAIL.test(s)) errors[f.id] = "Please enter a valid email.";
    else if (f.type === "phone" && !/^[+()\d\s.\-x]+$/i.test(s)) errors[f.id] = "Please enter a valid phone number.";
    else if (f.type === "number" && !Number.isFinite(Number(s))) errors[f.id] = "Please enter a number.";
    else if (f.type === "date" && !/^\d{4}-\d{2}-\d{2}$/.test(s)) errors[f.id] = "Please enter a date.";
    else if (hasOptions(f.type) && !(f.options ?? []).includes(s)) errors[f.id] = "Please choose from the options shown.";
  }
  return errors;
}

/** Problems that stop a form from being saved in the admin. */
export function formProblems(f: FormDef): string[] {
  const p: string[] = [];
  if (!FORM_ID_RE.test(f.id)) p.push("The web address may use only lowercase letters, numbers and dashes.");
  if (!f.name.trim()) p.push("Give the form a name.");
  if (!f.submitLabel.trim()) p.push("Add the button text.");
  if (f.fields.length > FORM_LIMITS.fields) p.push(`A form can have up to ${FORM_LIMITS.fields} questions.`);
  for (const c of REQUIRED_CORE) if (!f.fields.some((x) => x.core === c)) p.push(`The form needs its ${c === "email" ? "email" : c === "firstName" ? "first name" : "last name"} question.`);
  const ids = new Set<string>();
  f.fields.forEach((x, i) => {
    if (!x.label.trim()) p.push(`Question ${i + 1} needs a label.`);
    if (ids.has(x.id)) p.push(`Question ${i + 1} is listed twice.`);
    ids.add(x.id);
    if (hasOptions(x.type)) {
      const opts = (x.options ?? []).map((o) => o.trim());
      if (!opts.length || opts.some((o) => !o)) p.push(`"${x.label || `Question ${i + 1}`}" needs its options filled in.`);
      if (new Set(opts).size !== opts.length) p.push(`"${x.label || `Question ${i + 1}`}" has the same option twice.`);
    }
  });
  if (f.signup.mode !== "off" && !f.signup.list.trim()) p.push("Name the list people join when they sign up.");
  for (const a of f.notifyTo) if (a.trim() && !EMAIL.test(a.trim())) p.push(`"${a}" isn't an email address.`);
  return [...new Set(p)];
}
