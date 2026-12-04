"use client";

import { DEFAULT_SIGNUP_LABEL, type FormSignup } from "@/lib/forms/types";
import { cx } from "../ui/primitives";

/** The optional "keep me updated" box (Forms page → mailing-list sign-up: "checkbox"). */
export function SignupBox({ signup, checked, onChange }: { signup: FormSignup; checked: boolean; onChange: (v: boolean) => void }) {
  if (signup.mode !== "checkbox") return null;
  return (
    <label className="mt-8 flex cursor-pointer items-start gap-3 text-[15px] leading-snug text-carbon/80 has-[:focus-visible]:[&>span]:ring-2 has-[:focus-visible]:[&>span]:ring-fern">
      <input type="checkbox" className="sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span aria-hidden className={cx("mt-0.5 grid size-5 shrink-0 place-items-center rounded-[6px] ring-1 transition-colors duration-300", checked ? "bg-carbon ring-carbon" : "bg-paper ring-carbon/30")}>
        <svg viewBox="0 0 12 12" className={cx("size-3", checked ? "opacity-100" : "opacity-0")}>
          <path d="M2.5 6.3 5 8.6 9.5 3.6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="text-fern" />
        </svg>
      </span>
      <span>{signup.label || DEFAULT_SIGNUP_LABEL}</span>
    </label>
  );
}
