"use client";
import { useSyncExternalStore } from "react";
import { useAdminSession, useSiteState } from "./session-context";
import { Crown, Lock, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { LIMITS, PLAN_COOKIE, PLAN_INFO, UPGRADE_NOTE, isPlan, type Plan } from "@/lib/admin/plans";
import { cn } from "@/lib/admin/utils";
import { Button } from "@/components/admin/ui/button";
import { Card } from "@/components/admin/ui/card";

const noop = () => () => {};

/**
 * The signed-in admin's plan: from the server session inside the admin shell,
 * else the readable cookie proxy.ts keeps in step with the admins table.
 */
export function usePlan(): Plan {
  const session = useAdminSession();
  const fromCookie = useSyncExternalStore<Plan>(
    noop,
    () => {
      const v = document.cookie.match(new RegExp(`(?:^|; )${PLAN_COOKIE}=([^;]*)`))?.[1];
      return isPlan(v) ? v : "platinum";
    },
    () => "platinum",
  );
  return session?.plan ?? fromCookie;
}

export function requestUpgrade() {
  toast.success("Upgrade request sent", { description: "Our team will be in touch about moving to Platinum." });
}

export function UpgradeButton({ className, size = "default" }: { className?: string; size?: "default" | "sm" }) {
  return (
    <Button size={size} onClick={requestUpgrade} className={cn("bg-brand text-brand-foreground hover:bg-[#9bbb80]", className)}>
      <Sparkles /> Upgrade to Platinum
    </Button>
  );
}

/** Small "Locked" chip for nav items, fields and cards. */
export function LockChip({ className, label = "Locked" }: { className?: string; label?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full bg-zinc-100 px-1.5 text-[10px] font-medium leading-4 text-zinc-500", className)}>
      <Lock className="size-2.5" /> {label}
    </span>
  );
}

/** Full-width card shown in place of a feature the plan doesn't include. */
export function LockedPanel({ title, children, className }: { title: string; children?: React.ReactNode; className?: string }) {
  const plan = usePlan();
  return (
    <Card className={cn("flex flex-col items-center px-6 py-14 text-center", className)}>
      <span className="flex size-12 items-center justify-center rounded-full bg-zinc-100 text-zinc-500">
        <Lock className="size-5" />
      </span>
      <h2 className="mt-4 text-[19px] font-semibold tracking-tight">{title}</h2>
      <p className="mt-1 text-[13px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
        Not included in {PLAN_INFO[plan].label}
      </p>
      {children && <div className="mt-3 max-w-lg text-[14px] leading-relaxed text-muted-foreground">{children}</div>}
      <p className="mt-5 max-w-lg rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] leading-relaxed text-amber-900">{UPGRADE_NOTE}</p>
      <UpgradeButton className="mt-5" />
    </Card>
  );
}

function Meter({ label, used, max, note }: { label: string; used: number; max: number; note: string }) {
  const full = used >= max;
  return (
    <div>
      <div className="flex items-center justify-between text-[12px]">
        <span className="text-sidebar-foreground">{label}</span>
        <span className={cn("font-medium tabular", full ? "text-amber-300" : "text-white")}>
          {used}/{max}
        </span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className={cn("h-full rounded-full", full ? "bg-amber-400" : "bg-brand")} style={{ width: `${Math.min(100, (used / max) * 100)}%` }} />
      </div>
      <div className="mt-1 text-[10.5px] text-sidebar-muted">{note}</div>
    </div>
  );
}

/** Sidebar card: the plan, and on Gold what's left of today's / this week's allowance. */
export function PlanCard({ compact = false }: { compact?: boolean }) {
  const plan = usePlan();
  const site = useSiteState();
  const info = PLAN_INFO[plan];
  if (compact) {
    return (
      <div className="flex justify-center" title={`${info.label} plan`}>
        <span className={cn("flex size-9 items-center justify-center rounded-full", plan === "gold" ? "bg-amber-400/15 text-amber-300" : "bg-brand/15 text-brand")}>
          <Crown className="size-4" />
        </span>
      </div>
    );
  }
  return (
    <div className="space-y-3 rounded-xl border border-sidebar-border bg-sidebar-accent/50 p-3">
      <div className="flex items-center gap-2">
        <Crown className={cn("size-4", plan === "gold" ? "text-amber-300" : "text-brand")} />
        <span className="text-[13px] font-semibold text-white">{info.label} plan</span>
        <span className="ml-auto text-[11px] text-sidebar-muted">{info.tagline}</span>
      </div>
      {plan === "gold" && (
        <>
          <Meter label="Pages edited today" used={site.usage.pagesToday.length} max={LIMITS.gold.pagesPerDay} note="Resets at midnight" />
          <Meter label="Image changes this week" used={site.usage.imagesThisWeek} max={LIMITS.gold.imagesPerWeek} note="Resets every Monday" />
          <UpgradeButton size="sm" className="w-full" />
        </>
      )}
    </div>
  );
}
