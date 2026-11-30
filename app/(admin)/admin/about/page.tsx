import type { Metadata } from "next";
import { AboutEditor } from "@/components/admin/pages/about-editor";

export const metadata: Metadata = { title: "About" };

export default function Page() {
  return <AboutEditor />;
}
