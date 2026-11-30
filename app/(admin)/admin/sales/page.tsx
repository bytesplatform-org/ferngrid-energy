import type { Metadata } from "next";
import { PlanGate } from "@/components/admin/shell/plan-gate";
import { SalesOverview } from "@/components/admin/sales/overview-view";

export const metadata: Metadata = { title: "Sales Overview" };

export default function Page() {
  return (
    <PlanGate area="sales">
      <SalesOverview />
    </PlanGate>
  );
}
