"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { areaLocked } from "@/lib/admin/plans";
import { CONTENT_PAGES } from "@/lib/admin/site-content";
import { useAdmin } from "@/lib/admin/store";
import { LockedPanel, usePlan } from "./plan";

const COPY = {
  dashboard: {
    title: "Dashboard",
    body: "Enquiry totals, charts and recent activity are part of the full admin panel. You can still edit the website's pages from the menu.",
  },
  enquiries: {
    title: "Enquiries inbox",
    body: null,
  },
  sales: {
    title: "Sales & outreach",
    body: "Accounts, the deal pipeline, email sequences, tasks and marketing reports for selling FEST to Balancing Authorities.",
  },
} as const;

/** Shows the feature on plans that include it, and a locked panel on plans that don't. */
export function PlanGate({ area, children }: { area: keyof typeof COPY; children: React.ReactNode }) {
  const plan = usePlan();
  const { content } = useAdmin();
  if (!areaLocked(plan, area)) return <>{children}</>;
  const copy = COPY[area];
  return (
    <div className="space-y-6 pt-2">
      <LockedPanel title={copy.title}>
        {area === "enquiries" ? (
          <>
            On your plan, enquiries from the contact form arrive by email at{" "}
            <span className="font-medium text-foreground">{content.site.email}</span>. The inbox, with status tracking, search and CSV export, comes with
            Platinum.
          </>
        ) : (
          copy.body
        )}
      </LockedPanel>
      {area === "dashboard" && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {CONTENT_PAGES.filter((p) => p.id !== "settings").map((p) => (
            <Link key={p.id} href={p.href} className="flex items-center justify-between rounded-xl border border-border px-4 py-3 text-[14px] font-medium hover:bg-zinc-50">
              Edit {p.label}
              <ArrowRight className="size-4 text-zinc-400" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
