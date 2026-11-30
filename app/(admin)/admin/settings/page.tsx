import type { Metadata } from "next";
import { SettingsEditor } from "@/components/admin/pages/settings-editor";

export const metadata: Metadata = { title: "Site Settings" };

export default function Page() {
  return <SettingsEditor />;
}
