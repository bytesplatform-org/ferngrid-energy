import type { Metadata } from "next";
import { NercEditor } from "@/components/admin/pages/nerc-editor";

export const metadata: Metadata = { title: "NERC BAL-007-1" };

export default function Page() {
  return <NercEditor />;
}
