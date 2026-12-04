import type { Metadata } from "next";
import { Suspense } from "react";
import { PlanGate } from "@/components/admin/shell/plan-gate";
import { MarketingTabs } from "@/components/admin/marketing/marketing-tabs";
import { PageSkeleton } from "@/components/admin/shared/page-skeleton";
import { requireAdmin } from "@/lib/admin/auth";
import { loadBulkEmail } from "@/lib/admin/bulk-data";
import { areaLocked } from "@/lib/admin/plans";

export const metadata: Metadata = { title: "Marketing" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Marketing />
    </Suspense>
  );
}

/** Campaign overview, bulk email and the audience (Platinum only). */
async function Marketing() {
  const admin = await requireAdmin();
  if (areaLocked(admin.plan, "sales")) return <PlanGate area="sales">{null}</PlanGate>;
  return <MarketingTabs data={await loadBulkEmail()} />;
}
