import type { Metadata } from "next";
import { Suspense } from "react";
import { PlanGate } from "@/components/admin/shell/plan-gate";
import { DashboardView } from "@/components/admin/dashboard/dashboard-view";
import { PageSkeleton } from "@/components/admin/shared/page-skeleton";
import { requireAdmin } from "@/lib/admin/auth";
import { listEnquiries } from "@/lib/admin/enquiry-data";
import { areaLocked } from "@/lib/admin/plans";

export const metadata: Metadata = { title: "Dashboard" };

export default function AdminDashboardPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  const admin = await requireAdmin();
  if (areaLocked(admin.plan, "dashboard")) return <PlanGate area="dashboard">{null}</PlanGate>;
  return <DashboardView enquiries={await listEnquiries()} />;
}
