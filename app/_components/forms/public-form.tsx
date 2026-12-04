"use client";

import { useState, type FormEvent } from "react";
import { usePathname } from "next/navigation";
import { submitForm } from "@/lib/forms/submit";
import { validateValues, type FormDef, type Values } from "@/lib/forms/types";
import { ExtraQuestion } from "./question";
import { SignupBox } from "./signup-box";

type GtagWindow = Window & { gtag?: (...args: unknown[]) => void };

/**
 * A form built in the admin (/forms/{id}). Same look and flow as the contact
 * form: checks in the browser, then the server checks again and saves it to
 * the inbox; the thank-you message replaces the form only once it's saved.
 */
export function PublicForm({ form, email }: { form: Pick<FormDef, "id" | "fields" | "submitLabel" | "successMessage" | "signup">; email: string }) {
  const [values, setValues] = useState<Values>({});
  const [tried, setTried] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [website, setWebsite] = useState(""); // honeypot
  const [subscribe, setSubscribe] = useState(false);
  const pathname = usePathname();
  const errors = tried ? { ...validateValues(form.fields, values), ...serverErrors } : serverErrors;

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (sending) return;
    setTried(true);
    setFailure(null);
    setServerErrors({});
    if (Object.keys(validateValues(form.fields, values)).length) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-pf] [aria-invalid='true']")?.focus());
      return;
    }
    setSending(true);
    let result: Awaited<ReturnType<typeof submitForm>>;
    try {
      result = await submitForm(form.id, { values, website, sourcePage: pathname, subscribe });
    } catch {
      result = { ok: false, error: "Sorry, the form couldn't be sent." };
    }
    setSending(false);
    if (result.ok) {
      (window as GtagWindow).gtag?.("event", "generate_lead", { form_name: form.id });
      setSent(true);
      return;
    }
    setServerErrors(result.fieldErrors ?? {});
    setFailure(result.error);
  };

  if (sent) {
    return (
      <div role="status" className="rounded-[24px] bg-carbon p-8 text-paper md:p-12">
        <p className="font-display text-[clamp(1.6rem,3vw,2.4rem)] leading-tight text-fern">Thank you.</p>
        <p className="mt-4 max-w-[52ch] text-paper/75">{form.successMessage || "Your message has reached our team, and we'll be in touch soon."}</p>
      </div>
    );
  }

  return (
    <form data-pf noValidate onSubmit={submit} aria-busy={sending} className="relative rounded-[24px] bg-white p-6 shadow-[0_40px_90px_-50px_rgb(18_22_10/0.55)] md:p-10">
      <div aria-hidden className="absolute top-0 -left-[9999px] size-px overflow-hidden">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
        </label>
      </div>
      <div className="grid gap-x-8 gap-y-8 md:grid-cols-2">
        {form.fields.map((f) => (
          <div key={f.id} className={f.half ? undefined : "md:col-span-2"}>
            <ExtraQuestion
              field={f}
              value={values[f.id]}
              error={errors[f.id]}
              onChange={(v) => {
                setValues((x) => ({ ...x, [f.id]: v }));
                setServerErrors((errs) => {
                  const next = { ...errs };
                  delete next[f.id];
                  return next;
                });
              }}
            />
          </div>
        ))}
      </div>

      <SignupBox signup={form.signup} checked={subscribe} onChange={setSubscribe} />

      {failure && (
        <div role="alert" className="mt-10 rounded-[14px] bg-carbon/5 p-4 text-[15px] leading-relaxed text-carbon ring-1 ring-carbon/15">
          {failure} Nothing you typed has been lost: please try again, or email us at{" "}
          <a href={`mailto:${email}`} className="font-medium underline decoration-fern decoration-2 underline-offset-4">
            {email}
          </a>
          .
        </div>
      )}

      <button
        type="submit"
        disabled={sending}
        className="group relative mt-10 flex h-14 w-full items-center justify-center overflow-hidden rounded-full bg-carbon text-[15px] font-medium text-paper disabled:cursor-wait"
      >
        <span aria-hidden className="absolute inset-0 origin-left scale-x-0 bg-ink transition-transform duration-500 group-hover:scale-x-100" />
        <span className="relative">{sending ? "Sending…" : form.submitLabel}</span>
      </button>
    </form>
  );
}
