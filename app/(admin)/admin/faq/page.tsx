import type { Metadata } from "next";
import { FaqEditor } from "@/components/admin/pages/faq-editor";

export const metadata: Metadata = { title: "FAQ" };

export default function Page() {
  return <FaqEditor />;
}
