import type { Metadata } from "next";
import { ContactEditor } from "@/components/admin/pages/contact-editor";

export const metadata: Metadata = { title: "Contact" };

export default function Page() {
  return <ContactEditor />;
}
