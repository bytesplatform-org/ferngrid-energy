import type { Metadata } from "next";
import { FestEditor } from "@/components/admin/pages/fest-editor";

export const metadata: Metadata = { title: "FEST" };

export default function Page() {
  return <FestEditor />;
}
