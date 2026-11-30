import type { Metadata } from "next";
import { AdminToaster } from "@/components/admin/shell/admin-toaster";
import "./admin.css";

export const metadata: Metadata = {
  title: { default: "Admin | FernGrid Energy", template: "%s · FernGrid Admin" },
  robots: { index: false, follow: false },
};

/** Shared by /admin-login and /admin/*: admin styles and toasts, no website chrome. */
export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <AdminToaster />
    </>
  );
}
