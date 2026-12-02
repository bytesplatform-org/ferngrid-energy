"use client";
import { useActionState, useState, useSyncExternalStore } from "react";
import { ArrowRight, Eye, EyeOff, Inbox, Loader2, PenLine, Settings, ShieldCheck, type LucideIcon } from "lucide-react";
import { signIn, type SignInState } from "@/lib/admin/actions";
import { LOGIN_ERRORS } from "@/lib/admin/session";
import { Button } from "@/components/admin/ui/button";
import { Input } from "@/components/admin/ui/input";
import { Label } from "@/components/admin/ui/label";
import { Logo } from "@/components/admin/shell/logo";

const STEPS: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: PenLine, title: "Publish articles", body: "The BAL-007-1 guides and articles, with SEO checks as you write." },
  { icon: Inbox, title: "Answer enquiries", body: "Every contact-form enquiry in one inbox, with what each visitor is interested in." },
  { icon: Settings, title: "Keep the FAQ current", body: "Questions and answers, live on the website without a redeploy." },
];

const noop = () => () => {};
/** A `?name=` value from the URL, read without suspending the page. */
function useParam(name: string) {
  return useSyncExternalStore(
    noop,
    () => new URLSearchParams(window.location.search).get(name) ?? "",
    () => "",
  );
}

export function LoginView() {
  const [state, action, pending] = useActionState<SignInState, FormData>(signIn, null);
  const [show, setShow] = useState(false);
  const next = useParam("next");
  const urlError = useParam("error");
  const error = state?.error ?? (urlError in LOGIN_ERRORS ? LOGIN_ERRORS[urlError as keyof typeof LOGIN_ERRORS] : null);

  return (
    <div className="flex min-h-screen bg-frame p-3">
      <aside className="hidden flex-1 flex-col justify-between px-9 py-8 text-white lg:flex">
        <Logo dark />
        <div className="max-w-lg">
          <h1 className="text-[34px] font-semibold leading-[1.15] tracking-tight">
            Run <span className="text-brand">ferngrid-energy.com</span> from one place.
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-sidebar-foreground">
            The admin panel for FernGrid Energy&apos;s website: articles, the FAQ, images, and the enquiries that come in through the
            contact form.
          </p>
          <ul className="mt-9 space-y-2.5">
            {STEPS.map((s) => (
              <li key={s.title} className="flex items-start gap-3.5 rounded-2xl bg-sidebar-accent/70 p-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand text-brand-foreground">
                  <s.icon className="size-[18px]" />
                </span>
                <div>
                  <div className="text-[15px] font-medium text-white">{s.title}</div>
                  <div className="mt-0.5 text-[13px] leading-snug text-sidebar-foreground">{s.body}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex items-center gap-2 text-[12px] text-sidebar-muted">
          <ShieldCheck className="size-4" /> Secure sign-in · FernGrid Energy website admin
        </div>
      </aside>

      <main className="flex flex-1 items-center justify-center rounded-[24px] bg-background px-6 py-12 lg:max-w-[600px]">
        <div className="w-full max-w-sm">
          <div className="mb-10 lg:hidden">
            <Logo />
          </div>
          <h2 className="text-[28px] font-bold tracking-tight">Sign in</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">Welcome back to the FernGrid Energy website admin.</p>
          <form action={action} className="mt-8 space-y-4">
            <input type="hidden" name="next" value={next} />
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                defaultValue={state?.email}
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                required
                autoFocus
                className="h-11 bg-zinc-50 px-3.5"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  name="password"
                  type={show ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  className="h-11 bg-zinc-50 px-3.5 pr-11"
                  aria-invalid={!!error}
                  aria-describedby={error ? "login-error" : undefined}
                />
                <button
                  type="button"
                  onClick={() => setShow((s) => !s)}
                  aria-label={show ? "Hide password" : "Show password"}
                  className="absolute right-2 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:bg-zinc-100 hover:text-foreground"
                >
                  {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>
            {error && (
              <p id="login-error" role="alert" className="rounded-xl bg-red-50 px-3.5 py-2.5 text-[13px] text-red-700">
                {error}
              </p>
            )}
            <Button type="submit" className="h-11 w-full" disabled={pending}>
              {pending ? (
                <>
                  <Loader2 className="animate-spin" /> Signing in…
                </>
              ) : (
                <>
                  Sign in <ArrowRight />
                </>
              )}
            </Button>
          </form>
        </div>
      </main>
    </div>
  );
}
