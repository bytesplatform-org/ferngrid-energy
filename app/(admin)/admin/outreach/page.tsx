import type { Metadata } from "next";
import { PlanGate } from "@/components/admin/shell/plan-gate";
import { OutreachView } from "@/components/admin/sales/outreach-view";

export const metadata: Metadata = { title: "Outreach" };

export default function Page() {
  return (
    <PlanGate area="sales">
      <OutreachView />
    </PlanGate>
  );
}
