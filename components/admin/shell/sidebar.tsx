"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, Lock } from "lucide-react";
import { areaLocked } from "@/lib/admin/plans";
import { useAdmin } from "@/lib/admin/store";
import { cn, daysUntil } from "@/lib/admin/utils";
import { LogoBadge } from "./logo";
import { BRAND, NAV_GROUPS } from "./nav";
import { PlanCard, usePlan } from "./plan";
import { ProfileMenu } from "./profile-menu";
import { useAdminSession } from "./session-context";

export function isNavActive(pathname: string, href: string) {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(href + "/");
}

export function Sidebar({
  onNavigate,
  collapsed = false,
  onToggleCollapse,
}: {
  onNavigate?: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}) {
  const pathname = usePathname();
  const data = useAdmin();
  const plan = usePlan();
  const session = useAdminSession();
  const badges = {
    unread: session?.newCount ?? 0,
    tasks: data.sales.tasks.filter((t) => !t.done && daysUntil(t.due) <= 0).length,
  };
  return (
    <aside className={cn("flex h-full flex-col bg-sidebar text-sidebar-foreground transition-[width] duration-200", collapsed ? "w-[76px]" : "w-64")}>
      <div className={cn("flex h-[76px] items-center gap-2.5", collapsed ? "justify-center px-2" : "px-5")}>
        <button
          type="button"
          onClick={collapsed ? onToggleCollapse : undefined}
          tabIndex={collapsed ? 0 : -1}
          aria-label={collapsed ? "Expand sidebar" : undefined}
          className={cn("shrink-0 rounded-full", !collapsed && "cursor-default")}
        >
          <LogoBadge />
        </button>
        {!collapsed && (
          <>
            <div className="min-w-0 flex-1 leading-tight">
              <div className="text-[19px] font-bold tracking-tight text-white">{BRAND.name}</div>
              <div className="text-[11px] text-sidebar-muted">{BRAND.subtitle}</div>
            </div>
            {onToggleCollapse && (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label="Collapse sidebar"
                className="flex size-7 items-center justify-center rounded-full border border-sidebar-border text-sidebar-muted transition-colors hover:text-white"
              >
                <ArrowLeft className="size-3.5" />
              </button>
            )}
          </>
        )}
      </div>
      <nav className={cn("sidebar-scroll flex-1 overflow-y-auto py-4", collapsed ? "px-3" : "px-4")}>
        {NAV_GROUPS.map((group, gi) => (
          <div key={group.heading ?? gi} className={cn(gi > 0 && "mt-5")}>
            {group.heading &&
              (collapsed ? (
                <div className="mx-auto mb-3 h-px w-6 bg-sidebar-border" />
              ) : (
                <div className="mb-2 px-3 text-[11px] font-medium uppercase tracking-[0.12em] text-sidebar-muted">{group.heading}</div>
              ))}
            <ul className="space-y-1.5">
              {group.items.map((item) => {
                const active = isNavActive(pathname, item.href);
                const Icon = item.icon;
                const locked = item.area ? areaLocked(plan, item.area) : false;
                const partial = item.partial && plan !== "platinum";
                const badge = item.badge && !locked ? badges[item.badge] : 0;
                return (
                  <li key={item.href} className="relative">
                    {active && <span className={cn("absolute top-1/2 h-7 w-1 -translate-y-1/2 rounded-r-full bg-brand", collapsed ? "-left-3" : "-left-4")} />}
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      title={collapsed ? item.label : undefined}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "relative flex items-center gap-3 rounded-xl py-2.5 text-[15px] transition-colors",
                        collapsed ? "justify-center px-0" : "px-3",
                        active ? "bg-sidebar-accent font-medium text-brand" : "hover:bg-sidebar-accent/60 hover:text-white",
                      )}
                    >
                      <Icon className={cn("size-5 shrink-0", active ? "text-brand" : "text-sidebar-foreground")} />
                      {!collapsed && <span className={cn("flex-1 truncate", locked && !active && "text-sidebar-muted")}>{item.label}</span>}
                      {!collapsed && (locked || partial) && (
                        <span
                          title={locked ? "Not included in your plan" : "Only some settings are included in your plan"}
                          className="flex items-center gap-1 text-[10px] uppercase tracking-wide text-sidebar-muted"
                        >
                          <Lock className="size-3" />
                          {partial && "Partial"}
                        </span>
                      )}
                      {!collapsed && item.demo && !locked && (
                        <span
                          title="Demo: changes are kept in this browser only and don't change the live website yet."
                          className="rounded border border-sidebar-border px-1 text-[10px] uppercase tracking-wide text-sidebar-muted"
                        >
                          Demo
                        </span>
                      )}
                      {badge > 0 &&
                        (collapsed ? (
                          <span className="absolute right-2 top-1.5 size-2 rounded-full bg-brand" aria-label={`${badge} new`} />
                        ) : (
                          <span className="rounded-full bg-brand/15 px-1.5 text-[11px] font-medium text-brand tabular">{badge}</span>
                        ))}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="space-y-3 px-3 pb-4">
        <PlanCard compact={collapsed} />
        <ProfileMenu onNavigate={onNavigate} compact={collapsed} />
      </div>
    </aside>
  );
}
