import type { Metadata } from "next";
import { PlanGate } from "@/components/admin/shell/plan-gate";
import { DashboardView } from "@/components/admin/dashboard/dashboard-view";

export const metadata: Metadata = { title: "Dashboard" };

export default function AdminDashboardPage() {
  return (
    <PlanGate area="dashboard">
      <DashboardView />
    </PlanGate>
  );
}
