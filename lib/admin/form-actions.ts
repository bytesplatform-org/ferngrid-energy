"use server";

import { updateTag } from "next/cache";
import { serverClient } from "@/lib/supabase/server";
import {
  CONTACT_FORM_ID,
  CORE_FIELDS,
  FIELD_TYPES,
  FORMS_TAG,
  FORM_COLUMNS,
  FORM_LIMITS,
  formProblems,
  hasOptions,
  normalizeSignup,
  toForm,
  toFormRow,
  type FormDef,
  type FormField,
  type FormRow,
} from "@/lib/forms/types";
import { adminAction, type ActionResult } from "./auth";

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

function cleanField(f: FormField): FormField {
  const type = FIELD_TYPES.includes(f?.type) ? f.type : "text";
  const core = CORE_FIELDS.includes(f?.core as never) ? f.core : undefined;
  const out: FormField = {
    id: str(f?.id, 60) || `q-${Math.random().toString(36).slice(2, 8)}`,
    type,
    label: str(f?.label, FORM_LIMITS.label).trim(),
    required: f?.required === true,
  };
  if (core) out.core = core;
  if (hasOptions(type)) out.options = (Array.isArray(f?.options) ? f.options : []).slice(0, FORM_LIMITS.options).map((o) => str(o, FORM_LIMITS.option).trim());
  const placeholder = str(f?.placeholder, FORM_LIMITS.placeholder).trim();
  if (placeholder) out.placeholder = placeholder;
  const help = str(f?.help, FORM_LIMITS.help).trim();
  if (help) out.help = help;
  if (f?.half) out.half = true;
  return out;
}

function clean(raw: FormDef): FormDef {
  return {
    id: str(raw?.id, 60).trim().toLowerCase(),
    name: str(raw?.name, 80).trim(),
    heading: str(raw?.heading, 120).trim(),
    intro: str(raw?.intro, 2000).trim(),
    fields: (Array.isArray(raw?.fields) ? raw.fields : []).slice(0, FORM_LIMITS.fields + 1).map(cleanField),
    submitLabel: str(raw?.submitLabel, 40).trim(),
    successMessage: str(raw?.successMessage, 500).trim(),
    notifyTo: (Array.isArray(raw?.notifyTo) ? raw.notifyTo : []).map((x) => str(x, 254).trim().toLowerCase()).filter(Boolean).slice(0, 10),
    signup: normalizeSignup(raw?.signup),
    isPublished: raw?.isPublished === true,
    sortOrder: Number.isFinite(raw?.sortOrder) ? Math.trunc(raw.sortOrder) : 0,
  };
}

/**
 * Saves one form. `originalId` is its current id (null for a new form); a
 * changed id is a new web address. The contact form always stays published
 * and keeps its id and fixed questions.
 */
export async function saveForm(raw: FormDef, originalId: string | null): Promise<ActionResult<FormDef>> {
  return adminAction("enquiries", async () => {
    const form = clean(raw);
    const isContact = originalId === CONTACT_FORM_ID;
    if (isContact) {
      form.id = CONTACT_FORM_ID;
      form.isPublished = true;
    } else if (form.id === CONTACT_FORM_ID || form.id === "new") {
      return { ok: false, error: `"${form.id}" is reserved. Choose another web address.` };
    }
    const problems = formProblems(form);
    if (problems.length) return { ok: false, error: problems.slice(0, 3).join(" ") };

    const db = await serverClient();
    const row = toFormRow(form);
    if (originalId && originalId !== form.id) {
      const { data: clash } = await db.from("forms").select("id").eq("id", form.id).maybeSingle();
      if (clash) return { ok: false, error: `Another form already uses /forms/${form.id}.` };
      const { error } = await db.from("forms").update(row).eq("id", originalId);
      if (error) throw new Error(`Couldn't save: ${error.message}`);
      await db.from("enquiries").update({ form_id: form.id }).eq("form_id", originalId);
    } else if (originalId) {
      const { error } = await db.from("forms").update(row).eq("id", originalId);
      if (error) throw new Error(`Couldn't save: ${error.message}`);
    } else {
      const { error } = await db.from("forms").insert(row);
      if (error) {
        if (error.code === "23505") return { ok: false, error: `Another form already uses /forms/${form.id}.` };
        throw new Error(`Couldn't add the form: ${error.message}`);
      }
    }
    const { data, error } = await db.from("forms").select(FORM_COLUMNS).eq("id", form.id).single();
    if (error) throw new Error(error.message);
    updateTag(FORMS_TAG);
    return { ok: true, data: toForm(data as FormRow) };
  });
}

/** Deletes a form. Its enquiries stay in the inbox. */
export async function deleteForm(id: string): Promise<ActionResult> {
  return adminAction("enquiries", async () => {
    if (id === CONTACT_FORM_ID) return { ok: false, error: "The contact form can't be deleted." };
    const db = await serverClient();
    const { error, count } = await db.from("forms").delete({ count: "exact" }).eq("id", id);
    if (error) throw new Error(`Couldn't delete: ${error.message}`);
    if (!count) return { ok: false, error: "That form no longer exists." };
    updateTag(FORMS_TAG);
    return { ok: true };
  });
}
