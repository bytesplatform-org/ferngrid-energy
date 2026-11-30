import type { Metadata } from "next";
import { PlanGate } from "@/components/admin/shell/plan-gate";
import { AccountsView } from "@/components/admin/sales/accounts-view";

export const metadata: Metadata = { title: "Accounts" };

export default function Page() {
  return (
    <PlanGate area="sales">
      <AccountsView />
    </PlanGate>
  );
}
