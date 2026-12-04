import type { Metadata } from "next";
import { Suspense } from "react";
import { PlanGate } from "@/components/admin/shell/plan-gate";
import { EnquiriesView } from "@/components/admin/enquiries/enquiries-view";
import { PageSkeleton } from "@/components/admin/shared/page-skeleton";
import { requireAdmin } from "@/lib/admin/auth";
import { listEnquiries } from "@/lib/admin/enquiry-data";
import { listEmailTemplates, listForms } from "@/lib/admin/email-data";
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
  // Templates and form names are extras: the inbox still opens without them.
  const soft = <T,>(p: Promise<T>, fallback: T) =>
    p.catch((err) => {
      console.error("[inbox]", err);
      return fallback;
    });
  const [enquiries, templates, forms] = await Promise.all([listEnquiries(), soft(listEmailTemplates(), []), soft(listForms(), [])]);
  return <EnquiriesView enquiries={enquiries} templates={templates} forms={forms.map((f) => ({ id: f.id, name: f.name }))} />;
}
