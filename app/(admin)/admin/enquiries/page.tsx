import type { Metadata } from "next";
import { PlanGate } from "@/components/admin/shell/plan-gate";
import { EnquiriesView } from "@/components/admin/enquiries/enquiries-view";

export const metadata: Metadata = { title: "Enquiries" };

export default function Page() {
  return (
    <PlanGate area="enquiries">
      <EnquiriesView />
    </PlanGate>
  );
}
