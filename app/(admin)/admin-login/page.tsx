import type { Metadata } from "next";
import { LoginView } from "@/components/admin/login/login-view";

export const metadata: Metadata = { title: "Sign in" };

/** Signed-in visitors never see this page: proxy.ts sends them to /admin. */
export default function AdminLoginPage() {
  return <LoginView />;
}
