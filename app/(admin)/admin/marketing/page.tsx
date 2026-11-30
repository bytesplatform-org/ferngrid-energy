import type { Metadata } from "next";
import { PlanGate } from "@/components/admin/shell/plan-gate";
import { MarketingView } from "@/components/admin/sales/marketing-view";

export const metadata: Metadata = { title: "Marketing" };

export default function Page() {
  return (
    <PlanGate area="sales">
      <MarketingView />
    </PlanGate>
  );
}
