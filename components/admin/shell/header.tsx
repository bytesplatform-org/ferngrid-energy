"use client";
import { usePathname } from "next/navigation";
import { ExternalLink, Menu } from "lucide-react";
import { Button } from "@/components/admin/ui/button";
import { GlobalSearch } from "./global-search";
import { NAV_ITEMS, SITE_HREF } from "./nav";
import { NotificationsMenu } from "./notifications-menu";
import { usePlan } from "./plan";
import { areaLocked } from "@/lib/admin/plans";
import { isNavActive } from "./sidebar";

export function Header({ onMenu }: { onMenu: () => void }) {
  const pathname = usePathname();
  const plan = usePlan();
  const title = [...NAV_ITEMS].reverse().find((n) => isNavActive(pathname, n.href))?.label ?? "Admin";
  return (
    <header className="sticky top-0 z-30 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85 lg:rounded-t-[24px]">
      <div className="flex h-16 items-center gap-3 px-4 lg:h-[76px] lg:gap-4 lg:px-8">
        <button className="rounded-lg p-1.5 text-zinc-600 hover:bg-muted lg:hidden" onClick={onMenu} aria-label="Open navigation">
          <Menu className="size-5" />
        </button>
        <div className="min-w-0 flex-1">
          <span className="block truncate text-xl font-bold tracking-tight text-foreground lg:text-[26px]">{title}</span>
        </div>
        <div className="shrink-0 md:w-[340px]">
          <GlobalSearch />
        </div>
        <Button variant="outline" asChild className="hidden h-10 rounded-xl xl:inline-flex">
          <a href={SITE_HREF} target="_blank" rel="noreferrer">
            <ExternalLink /> View site
          </a>
        </Button>
        {!areaLocked(plan, "enquiries") && <NotificationsMenu />}
      </div>
    </header>
  );
}
