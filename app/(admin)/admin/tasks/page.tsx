import type { Metadata } from "next";
import { PlanGate } from "@/components/admin/shell/plan-gate";
import { TasksView } from "@/components/admin/sales/tasks-view";

export const metadata: Metadata = { title: "Tasks" };

export default function Page() {
  return (
    <PlanGate area="sales">
      <TasksView />
    </PlanGate>
  );
}
