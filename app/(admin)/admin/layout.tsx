import { Suspense } from "react";
import { AdminShell, ShellFallback } from "@/components/admin/shell/admin-shell";
import { requireAdmin } from "@/lib/admin/auth";
import { enquirySummary } from "@/lib/admin/enquiry-data";
import { loadSiteState } from "@/lib/admin/content-data";
import { areaLocked } from "@/lib/admin/plans";
import { emptySales, loadSales } from "@/lib/admin/sales-db";

/**
 * Every /admin page. proxy.ts turns away visitors who aren't signed-in admins;
 * this checks again on the server (session + admins table) before rendering,
 * then hands the shell the admin's plan, the enquiry summary, the saved page copy
 * and the sales CRM's records.
 */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<ShellFallback />}>
      <SessionShell>{children}</SessionShell>
    </Suspense>
  );
}

async function SessionShell({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const [summary, site, sales] = await Promise.all([
    areaLocked(admin.plan, "enquiries") ? Promise.resolve({ newCount: 0, recent: [] }) : enquirySummary(),
    loadSiteState(admin),
    areaLocked(admin.plan, "sales") ? Promise.resolve(emptySales()) : loadSales(),
  ]);
  return <AdminShell session={{ email: admin.email, plan: admin.plan, ...summary, site, sales }}>{children}</AdminShell>;
}
