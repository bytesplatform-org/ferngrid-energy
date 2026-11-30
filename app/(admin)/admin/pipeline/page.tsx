import type { Metadata } from "next";
import { PlanGate } from "@/components/admin/shell/plan-gate";
import { PipelineView } from "@/components/admin/sales/pipeline-view";

export const metadata: Metadata = { title: "Pipeline" };

export default function Page() {
  return (
    <PlanGate area="sales">
      <PipelineView />
    </PlanGate>
  );
}
