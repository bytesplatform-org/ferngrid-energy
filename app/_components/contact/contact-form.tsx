"use client";

import { Fragment, useId, useRef, useState, type FormEvent } from "react";
import { usePathname } from "next/navigation";
import { CONTACT as BUILT_IN } from "@/lib/content";
import { submitEnquiry } from "@/lib/enquiries/submit";
import { SIGNUP_OFF, validateValues, type FormField, type FormSignup, type Values as Answers } from "@/lib/forms/types";
import { SignupBox } from "../forms/signup-box";
import { ExtraQuestion } from "../forms/question";
import { LIMITS, type FieldErrors } from "@/lib/enquiries/validate";
import { Block } from "../content/block";
import { useContent } from "../content/content-provider";
import { ArcSurface } from "../motion/arc-surface";
import { gsap, ScrollTrigger, useGSAP, MQ } from "../motion/gsap";
import { cx } from "../ui/primitives";

/** Until the Forms page says otherwise: the options as written in lib/content.ts. */
const BUILT_IN_INTERESTS: readonly string[] = BUILT_IN.form.interests;

type Values = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  business: string;
  message: string;
};
const EMPTY: Values = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  business: "",
  message: "",
};
const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

type GtagWindow = Window & { gtag?: (...args: unknown[]) => void };

/** Text input / textarea with a floating label and a fern underline that draws on focus. */
function Field({
  label,
  name,
  required,
  type = "text",
  value,
  onChange,
  error,
  multiline,
  autoComplete,
  maxLength,
}: {
  label: React.ReactNode;
  name: keyof Values;
  required?: boolean;
  type?: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  multiline?: boolean;
  autoComplete?: string;
  maxLength?: number;
}) {
  const id = useId();
  const common = {
    id,
    name,
    value,
    required,
    placeholder: " ",
    autoComplete,
    maxLength,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-err` : undefined,
    onChange: (e: { target: { value: string } }) => onChange(e.target.value),
    className:
      // the fern underline below is the focus indicator, so no ring here
      "peer block w-full border-b bg-transparent pt-6 pb-2.5 text-base text-carbon outline-none transition-colors focus-visible:shadow-none focus-visible:outline-none " +
      (error ? "border-carbon" : "border-carbon/25"),
  };
  return (
    <div data-cf-rise className="group relative">
      {multiline ? (
        <textarea
          {...common}
          rows={4}
          className={cx(common.className, "resize-y")}
        />
      ) : (
        <input type={type} {...common} />
      )}
      <label
        htmlFor={id}
        className="pointer-events-none absolute top-6 left-0 origin-left text-base text-carbon/50 transition-all duration-300 peer-focus:top-0 peer-focus:scale-[0.8] peer-focus:text-fern peer-[:not(:placeholder-shown)]:top-0 peer-[:not(:placeholder-shown)]:scale-[0.8]"
      >
        {label}
        {required && " *"}
      </label>
      <span
        aria-hidden
        className="absolute bottom-0 left-0 h-[2px] w-full origin-left scale-x-0 bg-fern transition-transform duration-500 peer-focus:scale-x-100"
      />
      {error && (
        <p id={`${id}-err`} className="text-label mt-2 text-carbon">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * The contact form (fields and choices verbatim from the live page).
 * - Floating labels, fern underlines on focus, interest cards whose checks draw.
 * - A live checklist of the required items lights up as they're completed.
 * - Submit validates, sends the button's fern "charge" across while the
 *   enquiry goes to the server (saved in Supabase, emailed through Resend).
 *   The confirmation replaces the form only once the server confirms; on an
 *   error the form stays filled in and the email address is offered instead.
 */
export function ContactForm({
  interests: INTERESTS = BUILT_IN_INTERESTS,
  extras = [],
  signup = SIGNUP_OFF,
}: {
  /** The "interested in" options (Forms page); the server checks against the same list. */
  interests?: readonly string[];
  /** Extra questions added on the Forms page, shown before the message. */
  extras?: FormField[];
  /** Mailing-list sign-up (Forms page): an optional "keep me updated" box. */
  signup?: FormSignup;
} = {}) {
  const { contact: CONTACT, site: SITE } = useContent();
  const { form } = CONTACT;
  const F = form.fields;
  const ref = useRef<HTMLElement>(null);
  const [values, setValues] = useState<Values>(EMPTY);
  const [interests, setInterests] = useState<string[]>([]);
  const [tried, setTried] = useState(false);
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [serverErrors, setServerErrors] = useState<FieldErrors>({});
  const [website, setWebsite] = useState(""); // honeypot
  const [extra, setExtra] = useState<Answers>({});
  const [subscribe, setSubscribe] = useState(false);
  const [extraServerErrors, setExtraServerErrors] = useState<Record<string, string>>({});
  const extraErrors = tried ? { ...validateValues(extras, extra), ...extraServerErrors } : extraServerErrors;
  const pathname = usePathname();
  const set = (k: keyof Values) => (v: string) =>
    setValues((s) => ({ ...s, [k]: v }));

  const checks = [
    { label: F.firstName, ok: values.firstName.trim().length > 0 },
    { label: F.lastName, ok: values.lastName.trim().length > 0 },
    { label: F.email, ok: isEmail(values.email) },
    { label: form.interestsLabel, ok: interests.length > 0 },
  ];
  const err = (ok: boolean, msg = "Please fill in this field.") =>
    tried && !ok ? msg : undefined;
  /** Client-side message first, else what the server said about the field. */
  const fieldErr = (k: keyof FieldErrors, local?: string) =>
    local ?? serverErrors[k];

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MQ.motion, () => {
        gsap.from("[data-cf-word]", {
          yPercent: 110,
          duration: 1.1,
          stagger: 0.06,
          ease: "expo.out",
          scrollTrigger: {
            trigger: "[data-cf-head]",
            start: "top 85%",
            once: true,
          },
        });
        gsap.from("[data-cf-aside] > *:not(h2)", {
          y: 24,
          autoAlpha: 0,
          duration: 0.9,
          stagger: 0.08,
          ease: "expo.out",
          scrollTrigger: {
            trigger: "[data-cf-head]",
            start: "top 80%",
            once: true,
          },
        });
        gsap.from("[data-cf-rise]", {
          y: 34,
          autoAlpha: 0,
          duration: 0.9,
          stagger: 0.05,
          ease: "expo.out",
          scrollTrigger: {
            trigger: "[data-cf-form]",
            start: "top 85%",
            once: true,
          },
        });

        // Like the other pages' last scenes: once the form's bottom reaches the
        // bottom of the screen it holds for one screen while the footer slides
        // up over it as a card (Footer stackOver="[data-cf-inner]").
        ScrollTrigger.create({
          trigger: ref.current,
          start: "bottom bottom",
          end: () => `+=${window.innerHeight}`,
          pin: true,
          invalidateOnRefresh: true,
        });
      });
    },
    { scope: ref },
  );

  const toggle = (it: string, el: HTMLElement) => {
    const on = !interests.includes(it);
    setInterests((s) => (on ? [...s, it] : s.filter((x) => x !== it)));
    if (window.matchMedia(MQ.motion).matches) {
      const tick = el.querySelector("[data-cf-tick]");
      if (on && tick)
        gsap.fromTo(
          tick,
          { strokeDashoffset: 1 },
          { strokeDashoffset: 0, duration: 0.4, ease: "power2.out" },
        );
      gsap.fromTo(
        el,
        { scale: 0.97 },
        { scale: 1, duration: 0.5, ease: "elastic.out(1, 0.5)" },
      );
    }
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (sending) return;
    setTried(true);
    setFailure(null);
    setServerErrors({});
    setExtraServerErrors({});
    if (!checks.every((c) => c.ok) || Object.keys(validateValues(extras, extra)).length) {
      const first = ref.current?.querySelector<HTMLElement>(
        "[aria-invalid='true'], [data-cf-interests-err]",
      );
      first?.focus?.();
      return;
    }

    setSending(true);
    const charge = ref.current?.querySelector("[data-cf-charge]");
    const motion = window.matchMedia(MQ.motion).matches;
    const anim =
      charge && motion
        ? new Promise<void>((done) => {
            gsap.fromTo(
              charge,
              { scaleX: 0 },
              {
                scaleX: 1,
                duration: 0.7,
                ease: "power2.inOut",
                onComplete: done,
              },
            );
          })
        : Promise.resolve();

    let result: Awaited<ReturnType<typeof submitEnquiry>>;
    try {
      [result] = await Promise.all([
        submitEnquiry({ ...values, interests, website, sourcePage: pathname, extra, subscribe }),
        anim,
      ]);
    } catch {
      result = { ok: false, error: "Sorry, the form couldn't be sent." };
    }
    setSending(false);

    if (result.ok) {
      (window as GtagWindow).gtag?.("event", "generate_lead", {
        form_name: "contact",
      });
      setSent(true);
      return;
    }
    if (charge)
      gsap.to(charge, { scaleX: 0, duration: 0.4, ease: "power2.out" });
    setServerErrors(result.fieldErrors ?? {});
    setExtraServerErrors(result.extraErrors ?? {});
    setFailure(result.error);
  };

  return (
    <section
      ref={ref}
      aria-labelledby="contact-form-title"
      className="surface-light arc-next relative z-10 px-5 pb-24 md:px-10 md:pb-32"
    >
      <ArcSurface tone="paper" parallax="[data-ch-inner]" />

      {/* Inner wrapper: the footer pushes this back as it slides over (scaled about
          the middle of the visible screen at the bottom of the section). */}
      <div
        data-cf-inner
        className="mx-auto grid max-w-[1300px] origin-[50%_calc(100%-50svh)] gap-12 will-change-transform lg:grid-cols-12 lg:gap-10"
      >
        {/* Left: heading, live checklist, direct contact */}
        <aside
          data-cf-aside
          className="lg:sticky lg:top-28 lg:col-span-4 lg:self-start"
        >
          <Block
            path={["contact", "form", "heading"]}
            as="h2"
            attrs={{ id: "contact-form-title", "data-cf-head": "" }}
            className="font-condensed text-[clamp(2.6rem,5vw,5.5rem)] leading-[0.88] uppercase"
          >
            <h2
              id="contact-form-title"
              data-cf-head
              className="font-condensed text-[clamp(2.6rem,5vw,5.5rem)] leading-[0.88] uppercase"
            >
              {form.heading.split(" ").map((w, i) => (
                <Fragment key={i}>
                  {i > 0 && " "}
                  <span className="inline-block overflow-hidden pb-[0.05em] align-bottom">
                    <span
                      data-cf-word
                      className={cx("inline-block", i === 1 && "text-fern")}
                    >
                      {w}
                    </span>
                  </span>
                </Fragment>
              ))}
            </h2>
          </Block>
          <span aria-hidden className="mt-5 block h-[2px] w-20 bg-fern" />
          {/* the intro (it used to play in the hero's scroll scene) */}
          <Block
            path={["contact", "intro"]}
            className="mt-6 max-w-[40ch] text-[15px] leading-relaxed text-carbon/75"
          >
            <p className="mt-6 max-w-[40ch] text-[15px] leading-relaxed text-carbon/75">
              {CONTACT.intro}
            </p>
          </Block>
          <Block
            path={["contact", "outro"]}
            className="mt-3 text-[15px] font-medium text-carbon"
          >
            <p className="mt-3 text-[15px] font-medium text-carbon">
              {CONTACT.outro}
            </p>
          </Block>

          <ul aria-label="Required" className="mt-8 space-y-3">
            {checks.map((c) => (
              <li key={c.label} className="flex items-center gap-3 text-[15px]">
                <span
                  aria-hidden
                  className={cx(
                    "grid size-5 place-items-center rounded-full ring-1 transition-[background-color,box-shadow] duration-500",
                    c.ok ? "bg-fern ring-fern" : "ring-carbon/25",
                  )}
                >
                  <svg
                    viewBox="0 0 12 12"
                    className={cx(
                      "size-3 transition-opacity duration-300",
                      c.ok ? "opacity-100" : "opacity-0",
                    )}
                  >
                    <path
                      d="M2.5 6.3 5 8.6 9.5 3.6"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      className="text-carbon"
                    />
                  </svg>
                </span>
                <span
                  className={cx(
                    "transition-colors duration-300",
                    c.ok ? "text-carbon" : "text-carbon/55",
                  )}
                >
                  {c.label} *
                </span>
              </li>
            ))}
          </ul>

          <div className="text-label-md mt-10 space-y-3 border-t border-carbon/15 pt-6">
            <a
              href={`mailto:${SITE.email}`}
              className="block normal-case tracking-[0.06em] text-carbon hover:text-fern"
            >
              {SITE.email}
            </a>
            <a
              href={SITE.phoneHref}
              className="block text-carbon hover:text-fern"
            >
              {SITE.phone}
            </a>
          </div>
        </aside>

        {/* Right: the form (or the confirmation) */}
        <div className="lg:col-span-8">
          {sent ? (
            <div
              role="status"
              className="rounded-[24px] bg-carbon p-8 text-paper md:p-12"
            >
              <Block
                path={["contact", "outro"]}
                className="font-display text-[clamp(1.6rem,3vw,2.8rem)] leading-tight text-fern"
              >
                <p className="font-display text-[clamp(1.6rem,3vw,2.8rem)] leading-tight text-fern">
                  {CONTACT.outro}
                </p>
              </Block>
              <p className="mt-4 max-w-[52ch] text-paper/75">
                Thank you, {values.firstName}. Your message has reached our
                team, and we&apos;ll reply to {values.email}.
              </p>
            </div>
          ) : (
            <form
              data-cf-form
              noValidate
              onSubmit={submit}
              className="relative rounded-[24px] bg-white p-6 shadow-[0_40px_90px_-50px_rgb(18_22_10/0.55)] md:p-10"
              aria-busy={sending}
            >
              {/* Honeypot: hidden from people and screen readers; bots fill it in. */}
              <div
                aria-hidden
                className="absolute top-0 -left-[9999px] size-px overflow-hidden"
              >
                <label>
                  Website
                  <input
                    type="text"
                    name="website"
                    tabIndex={-1}
                    autoComplete="off"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                  />
                </label>
              </div>
              <div className="grid gap-x-8 gap-y-6 md:grid-cols-2">
                <Field
                  label={
                    <Block
                      path={["contact", "form", "fields", "firstName"]}
                      as="span"
                    >
                      {F.firstName}
                    </Block>
                  }
                  name="firstName"
                  required
                  value={values.firstName}
                  onChange={set("firstName")}
                  error={fieldErr("firstName", err(checks[0].ok))}
                  autoComplete="given-name"
                  maxLength={LIMITS.firstName}
                />
                <Field
                  label={
                    <Block
                      path={["contact", "form", "fields", "lastName"]}
                      as="span"
                    >
                      {F.lastName}
                    </Block>
                  }
                  name="lastName"
                  required
                  value={values.lastName}
                  onChange={set("lastName")}
                  error={fieldErr("lastName", err(checks[1].ok))}
                  autoComplete="family-name"
                  maxLength={LIMITS.lastName}
                />
                <Field
                  label={
                    <Block
                      path={["contact", "form", "fields", "email"]}
                      as="span"
                    >
                      {F.email}
                    </Block>
                  }
                  name="email"
                  type="email"
                  required
                  value={values.email}
                  onChange={set("email")}
                  error={fieldErr(
                    "email",
                    err(
                      checks[2].ok,
                      values.email ? "Please enter a valid email." : undefined,
                    ),
                  )}
                  autoComplete="email"
                  maxLength={LIMITS.email}
                />
                <Field
                  label={
                    <Block
                      path={["contact", "form", "fields", "phone"]}
                      as="span"
                    >
                      {F.phone}
                    </Block>
                  }
                  name="phone"
                  type="tel"
                  value={values.phone}
                  onChange={set("phone")}
                  error={fieldErr("phone")}
                  autoComplete="tel"
                  maxLength={LIMITS.phone}
                />
                <div className="md:col-span-2">
                  <Field
                    label={
                      <Block
                        path={["contact", "form", "fields", "business"]}
                        as="span"
                      >
                        {F.business}
                      </Block>
                    }
                    name="business"
                    value={values.business}
                    onChange={set("business")}
                    error={fieldErr("business")}
                    autoComplete="organization"
                    maxLength={LIMITS.business}
                  />
                </div>
              </div>

              <fieldset data-cf-rise className="mt-10">
                <legend className="text-label text-carbon/70">
                  <Block path={["contact", "form", "interestsLabel"]} as="span">
                    {form.interestsLabel}
                  </Block>{" "}
                  *
                </legend>
                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  {INTERESTS.map((it) => {
                    const on = interests.includes(it);
                    return (
                      <label
                        key={it}
                        className={cx(
                          "flex cursor-pointer items-start gap-3 rounded-[14px] p-4 text-[15px] leading-snug ring-1 transition-[background-color,box-shadow] duration-300 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-fern",
                          on
                            ? "bg-fern/15 ring-fern"
                            : "ring-carbon/15 hover:ring-carbon/40",
                        )}
                        onClick={(e) => {
                          e.preventDefault();
                          toggle(it, e.currentTarget);
                        }}
                      >
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={on}
                          readOnly
                          name="interests"
                          value={it}
                        />
                        <span
                          aria-hidden
                          className={cx(
                            "mt-0.5 grid size-5 shrink-0 place-items-center rounded-[6px] ring-1 transition-colors duration-300",
                            on
                              ? "bg-carbon ring-carbon"
                              : "bg-paper ring-carbon/30",
                          )}
                        >
                          <svg
                            viewBox="0 0 12 12"
                            className={cx(
                              "size-3",
                              on ? "opacity-100" : "opacity-0",
                            )}
                          >
                            <path
                              data-cf-tick
                              d="M2.5 6.3 5 8.6 9.5 3.6"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.8"
                              strokeLinecap="round"
                              pathLength={1}
                              strokeDasharray="1 1"
                              className="text-fern"
                            />
                          </svg>
                        </span>
                        <span>{it}</span>
                      </label>
                    );
                  })}
                </div>
                {((tried && interests.length === 0) ||
                  serverErrors.interests) && (
                  <p
                    data-cf-interests-err
                    tabIndex={-1}
                    className="text-label mt-3 text-carbon"
                  >
                    {interests.length === 0
                      ? "Please choose at least one."
                      : serverErrors.interests}
                  </p>
                )}
              </fieldset>

              {extras.length > 0 && (
                <div className="mt-10 grid gap-x-8 gap-y-6 md:grid-cols-2">
                  {extras.map((f) => (
                    <div key={f.id} data-cf-rise className={f.half ? undefined : "md:col-span-2"}>
                      <ExtraQuestion
                        field={f}
                        value={extra[f.id]}
                        error={extraErrors[f.id]}
                        onChange={(v) => {
                          setExtra((x) => ({ ...x, [f.id]: v }));
                          setExtraServerErrors((errs) => {
                            const next = { ...errs };
                            delete next[f.id];
                            return next;
                          });
                        }}
                      />
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-10">
                <Field
                  label={
                    <Block
                      path={["contact", "form", "fields", "message"]}
                      as="span"
                    >
                      {F.message}
                    </Block>
                  }
                  name="message"
                  multiline
                  value={values.message}
                  onChange={set("message")}
                  error={fieldErr("message")}
                  maxLength={LIMITS.message}
                />
              </div>

              <SignupBox signup={signup} checked={subscribe} onChange={setSubscribe} />

              {failure && (
                <div
                  role="alert"
                  className="mt-10 rounded-[14px] bg-carbon/5 p-4 text-[15px] leading-relaxed text-carbon ring-1 ring-carbon/15"
                >
                  {failure} Nothing you typed has been lost: please try again,
                  or email us at{" "}
                  <a
                    href={`mailto:${SITE.email}`}
                    className="font-medium underline decoration-fern decoration-2 underline-offset-4"
                  >
                    {SITE.email}
                  </a>
                  .
                </div>
              )}

              <button
                data-cf-rise
                type="submit"
                disabled={sending}
                className="group relative mt-10 flex h-14 w-full items-center justify-center overflow-hidden rounded-full bg-carbon text-[15px] font-medium text-paper disabled:cursor-wait"
              >
                <span
                  data-cf-charge
                  aria-hidden
                  className="absolute inset-0 origin-left scale-x-0 bg-fern"
                />
                <span
                  aria-hidden
                  className="absolute inset-0 origin-left scale-x-0 bg-ink transition-transform duration-500 group-hover:scale-x-100"
                />
                <span className="relative">
                  {sending ? (
                    "Sending…"
                  ) : (
                    <Block path={["contact", "form", "submit"]} as="span">
                      {form.submit}
                    </Block>
                  )}
                </span>
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
