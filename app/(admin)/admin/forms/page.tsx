import type { Metadata } from "next";
import { Suspense } from "react";
import { SITE } from "@/lib/content";
import { PlanGate } from "@/components/admin/shell/plan-gate";
import { FormsView } from "@/components/admin/forms/forms-view";
import { PageSkeleton } from "@/components/admin/shared/page-skeleton";
import { requireAdmin } from "@/lib/admin/auth";
import { listForms } from "@/lib/admin/email-data";
import { areaLocked } from "@/lib/admin/plans";

export const metadata: Metadata = { title: "Forms" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Forms />
    </Suspense>
  );
}

/** The contact form's editable parts and the forms built here (Platinum only). */
async function Forms() {
  const admin = await requireAdmin();
  if (areaLocked(admin.plan, "enquiries")) return <PlanGate area="enquiries">{null}</PlanGate>;
  return <FormsView initial={await listForms()} siteUrl={SITE.url} />;
}
