"use client";
import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowRightLeft, CalendarCheck, ClipboardList, Mail, MessageSquareText, Phone, Users } from "lucide-react";
import {
  PACKAGES,
  READINESS,
  STAGES,
  daysToDeadline,
  festFit,
  type Account,
  type ActivityType,
  type PackageId,
  type Readiness,
  type SalesActivity,
  type StageId,
} from "@/lib/admin/sales";
import { useAdmin } from "@/lib/admin/store";
import { cn, formatDateTime, relativeTime } from "@/lib/admin/utils";
import { Badge } from "@/components/admin/ui/badge";

export const useSales = () => useAdmin().sales;

/** Opens/closes the deal and account panels via ?deal= / ?account= on the current page. */
export function usePanels() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const set = useCallback(
    (key: "deal" | "account", id: string | null) => {
      const next = new URLSearchParams(params.toString());
      next.delete("deal");
      next.delete("account");
      if (id) next.set(key, id);
      const q = next.toString();
      router.push(q ? `${pathname}?${q}` : pathname, { scroll: false });
    },
    [params, pathname, router],
  );
  return {
    dealId: params.get("deal"),
    accountId: params.get("account"),
    openDeal: (id: string) => set("deal", id),
    openAccount: (id: string) => set("account", id),
    close: () => set("deal", null),
  };
}

export function StageDot({ stage, className }: { stage: StageId; className?: string }) {
  return <span className={cn("inline-block size-2 shrink-0 rounded-full", STAGES.find((s) => s.id === stage)?.tone, className)} />;
}

export function StageBadge({ stage }: { stage: StageId }) {
  return (
    <Badge variant={stage === "lost" ? "danger" : stage === "won" || stage === "onboarding" ? "success" : "outline"}>
      <StageDot stage={stage} className="size-1.5" />
      {STAGES.find((s) => s.id === stage)?.label}
    </Badge>
  );
}

const PACKAGE_TONE: Record<PackageId, string> = {
  basic: "border-zinc-200 bg-zinc-50 text-zinc-700",
  standard: "border-sky-200 bg-sky-50 text-sky-700",
  premium: "border-[#cfdcc3] bg-primary-soft text-[#3a4a2c]",
  training: "border-violet-200 bg-violet-50 text-violet-700",
  studies: "border-amber-200 bg-amber-50 text-amber-700",
};

export function PackageBadge({ pkg }: { pkg: PackageId }) {
  return <span className={cn("inline-flex items-center rounded-md border px-1.5 py-0.5 text-[11px] font-medium leading-4", PACKAGE_TONE[pkg])}>{PACKAGES[pkg].label}</span>;
}

export function ReadinessBadge({ readiness }: { readiness: Readiness }) {
  const r = READINESS[readiness];
  return (
    <Badge variant={r.tone} dot>
      {r.label}
    </Badge>
  );
}

export function FitBadge({ account }: { account: Account }) {
  const fit = festFit(account);
  return (
    <span
      title={account.inventoried ? "Stores oil/coal on site or runs dual-fuel units: FEST tracks that fuel hour by hour" : "Little stored fuel on site"}
      className={cn(
        "inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-medium leading-4",
        fit === "Strong" ? "bg-brand text-brand-foreground" : fit === "Good" ? "bg-primary-soft text-brand-strong" : "bg-zinc-100 text-zinc-600",
      )}
    >
      {fit} fit
    </span>
  );
}

/** Days until BAL-007-1 Near-Term ERAs are required. */
export function DeadlineChip({ className }: { className?: string }) {
  const d = daysToDeadline();
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full bg-dark px-2.5 py-1 text-[12px] font-medium text-white", className)}>
      <span className="size-1.5 rounded-full bg-brand" />
      {d > 0 ? `${d} days to BAL-007-1` : "BAL-007-1 in effect"}
    </span>
  );
}

const ACTIVITY_ICON: Record<ActivityType, { icon: React.ComponentType<{ className?: string }>; tone: string }> = {
  email: { icon: Mail, tone: "bg-sky-50 text-sky-600" },
  call: { icon: Phone, tone: "bg-emerald-50 text-emerald-600" },
  meeting: { icon: Users, tone: "bg-violet-50 text-violet-600" },
  note: { icon: MessageSquareText, tone: "bg-zinc-100 text-zinc-600" },
  stage: { icon: ArrowRightLeft, tone: "bg-amber-50 text-amber-600" },
  questionnaire: { icon: ClipboardList, tone: "bg-primary-soft text-brand-strong" },
  booking: { icon: CalendarCheck, tone: "bg-indigo-50 text-indigo-600" },
};

export function ActivityIcon({ type, className }: { type: ActivityType; className?: string }) {
  const { icon: Icon, tone } = ACTIVITY_ICON[type];
  return (
    <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-full", tone, className)}>
      <Icon className="size-3.5" />
    </span>
  );
}

const EMAIL_STATUS = { sent: "secondary", opened: "info", replied: "success" } as const;

export function ActivityTimeline({ items, showAccount = false, empty = "Nothing yet." }: { items: SalesActivity[]; showAccount?: boolean; empty?: string }) {
  const sales = useSales();
  if (!items.length) return <p className="py-6 text-center text-[13px] text-muted-foreground">{empty}</p>;
  return (
    <ol className="relative space-y-4 before:absolute before:bottom-2 before:left-[13px] before:top-2 before:w-px before:bg-border">
      {items.map((a) => {
        const account = showAccount ? sales.accounts.find((x) => x.id === a.accountId) : undefined;
        return (
          <li key={a.id} className="relative flex gap-3">
            <ActivityIcon type={a.type} className="relative z-10 ring-4 ring-card" />
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-[13px] font-medium">{a.title}</span>
                {a.status && (
                  <Badge variant={EMAIL_STATUS[a.status]} className="capitalize">
                    {a.status}
                  </Badge>
                )}
                {account && <span className="text-[12px] text-muted-foreground">· {account.name}</span>}
              </div>
              {a.subject && <div className="mt-0.5 truncate text-[12.5px] text-zinc-700">“{a.subject}”</div>}
              {a.body && a.type !== "email" && <p className="mt-0.5 whitespace-pre-line text-[12.5px] leading-relaxed text-muted-foreground">{a.body}</p>}
              <div className="mt-0.5 text-[11px] text-zinc-400" title={formatDateTime(a.at)}>
                {relativeTime(a.at)}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 text-[13px]">{children}</div>
    </div>
  );
}
