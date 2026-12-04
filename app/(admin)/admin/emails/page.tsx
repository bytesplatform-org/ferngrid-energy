import type { Metadata } from "next";
import { Suspense } from "react";
import { PlanGate } from "@/components/admin/shell/plan-gate";
import { EmailsView } from "@/components/admin/emails/emails-view";
import { PageSkeleton } from "@/components/admin/shared/page-skeleton";
import { requireAdmin } from "@/lib/admin/auth";
import { loadEmailAdmin } from "@/lib/admin/email-data";
import { areaLocked } from "@/lib/admin/plans";

export const metadata: Metadata = { title: "Emails" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Emails />
    </Suspense>
  );
}

/** Reply templates, the automatic reply, the team notification and the email design (Platinum only). */
async function Emails() {
  const admin = await requireAdmin();
  if (areaLocked(admin.plan, "enquiries")) return <PlanGate area="enquiries">{null}</PlanGate>;
  const { settings, templates, adminEmail, envTeam } = await loadEmailAdmin();
  return <EmailsView initialSettings={settings} initialTemplates={templates} adminEmail={adminEmail} envTeam={envTeam} />;
}
