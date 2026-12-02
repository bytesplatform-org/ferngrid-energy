import type { Metadata } from "next";
import { Suspense } from "react";
import { PlanGate } from "@/components/admin/shell/plan-gate";
import { EnquiriesView } from "@/components/admin/enquiries/enquiries-view";
import { PageSkeleton } from "@/components/admin/shared/page-skeleton";
import { requireAdmin } from "@/lib/admin/auth";
import { listEnquiries } from "@/lib/admin/enquiry-data";
import { areaLocked } from "@/lib/admin/plans";

export const metadata: Metadata = { title: "Enquiries" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Inbox />
    </Suspense>
  );
}

/** Contact-form enquiries from Supabase, newest first (Platinum only). */
async function Inbox() {
  const admin = await requireAdmin();
  if (areaLocked(admin.plan, "enquiries")) return <PlanGate area="enquiries">{null}</PlanGate>;
  return <EnquiriesView enquiries={await listEnquiries()} />;
}
