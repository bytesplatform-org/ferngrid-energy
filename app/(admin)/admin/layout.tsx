import { Suspense } from "react";
import { AdminShell, ShellFallback } from "@/components/admin/shell/admin-shell";

/**
 * Every /admin page. Sign-in is enforced before this renders, by proxy.ts.
 * Suspense: pages read search params (?tab=, ?enquiry=) on the client.
 */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<ShellFallback />}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
