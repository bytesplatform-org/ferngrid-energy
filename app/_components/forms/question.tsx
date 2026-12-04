"use client";

import { useId } from "react";
import { maxLength, type FormField } from "@/lib/forms/types";
import { cx } from "../ui/primitives";

/**
 * One question from a form built in the admin, in the site's form style
 * (floating label, fern underline, choice cards). Used for the contact form's
 * extra questions and for every question on /forms/{id}.
 */
export function ExtraQuestion({
  field: f,
  value,
  error,
  onChange,
}: {
  field: FormField;
  value: string | string[] | undefined;
  error?: string;
  onChange: (v: string | string[]) => void;
}) {
  const id = useId();
  const errId = `${id}-err`;
  const help = f.help ? <p className="mt-2 text-[13px] leading-snug text-carbon/55">{f.help}</p> : null;
  const errorText = error ? (
    <p id={errId} className="text-label mt-2 text-carbon">
      {error}
    </p>
  ) : null;

  if (f.type === "checkboxes" || f.type === "radio") {
    const list = Array.isArray(value) ? value : typeof value === "string" && value ? [value] : [];
    const multi = f.type === "checkboxes";
    return (
      <fieldset aria-describedby={error ? errId : undefined}>
        <legend className="text-label text-carbon/70">
          {f.label}
          {f.required && " *"}
        </legend>
        {help}
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {(f.options ?? []).map((opt) => {
            const on = list.includes(opt);
            return (
              <label
                key={opt}
                className={cx(
                  "flex cursor-pointer items-start gap-3 rounded-[14px] p-4 text-[15px] leading-snug ring-1 transition-[background-color,box-shadow] duration-300 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-fern",
                  on ? "bg-fern/15 ring-fern" : "ring-carbon/15 hover:ring-carbon/40",
                )}
              >
                <input
                  type={multi ? "checkbox" : "radio"}
                  name={`${id}-${f.id}`}
                  className="sr-only"
                  checked={on}
                  aria-invalid={error ? true : undefined}
                  onChange={() => onChange(multi ? (on ? list.filter((x) => x !== opt) : [...list, opt]) : opt)}
                />
                <span
                  aria-hidden
                  className={cx(
                    "mt-0.5 grid size-5 shrink-0 place-items-center ring-1 transition-colors duration-300",
                    multi ? "rounded-[6px]" : "rounded-full",
                    on ? "bg-carbon ring-carbon" : "bg-paper ring-carbon/30",
                  )}
                >
                  {multi ? (
                    <svg viewBox="0 0 12 12" className={cx("size-3", on ? "opacity-100" : "opacity-0")}>
                      <path d="M2.5 6.3 5 8.6 9.5 3.6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="text-fern" />
                    </svg>
                  ) : (
                    <span className={cx("size-2 rounded-full bg-fern", on ? "opacity-100" : "opacity-0")} />
                  )}
                </span>
                <span>{opt}</span>
              </label>
            );
          })}
        </div>
        {errorText}
      </fieldset>
    );
  }

  const text = typeof value === "string" ? value : "";
  const common = {
    id,
    name: f.id,
    value: text,
    required: f.required,
    maxLength: maxLength(f),
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? errId : undefined,
    className:
      "peer block w-full border-b bg-transparent pt-6 pb-2.5 text-base text-carbon outline-none transition-colors focus-visible:shadow-none focus-visible:outline-none " +
      (error ? "border-carbon" : "border-carbon/25"),
  };

  if (f.type === "select") {
    return (
      <div className="relative">
        <label htmlFor={id} className="text-label block text-carbon/70">
          {f.label}
          {f.required && " *"}
        </label>
        <select {...common} onChange={(e) => onChange(e.target.value)} className={cx(common.className, "cursor-pointer appearance-none pt-3")}>
          <option value="">{f.placeholder || "Choose…"}</option>
          {(f.options ?? []).map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
        <span aria-hidden className="pointer-events-none absolute right-1 bottom-3 text-carbon/50">
          ▾
        </span>
        {help}
        {errorText}
      </div>
    );
  }

  // Dates always show their own text, so the label sits up top for them.
  const floating = f.type !== "date";
  return (
    <div className="group relative">
      {f.type === "textarea" ? (
        <textarea {...common} rows={4} placeholder=" " onChange={(e) => onChange(e.target.value)} className={cx(common.className, "resize-y")} />
      ) : (
        <input
          {...common}
          type={f.type === "phone" ? "tel" : f.type === "number" ? "number" : f.type}
          inputMode={f.type === "number" ? "decimal" : undefined}
          placeholder={floating ? " " : undefined}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      <label
        htmlFor={id}
        className={cx(
          "pointer-events-none absolute left-0 origin-left text-base text-carbon/50 transition-all duration-300",
          floating
            ? "top-6 peer-focus:top-0 peer-focus:scale-[0.8] peer-focus:text-fern peer-[:not(:placeholder-shown)]:top-0 peer-[:not(:placeholder-shown)]:scale-[0.8]"
            : "top-0 scale-[0.8]",
        )}
      >
        {f.label}
        {f.required && " *"}
      </label>
      <span aria-hidden className="absolute bottom-0 left-0 h-[2px] w-full origin-left scale-x-0 bg-fern transition-transform duration-500 peer-focus:scale-x-100" />
      {help}
      {errorText}
    </div>
  );
}
