import type { Metadata } from "next";
import { EnquiriesView } from "@/components/admin/enquiries/enquiries-view";

export const metadata: Metadata = { title: "Enquiries" };

export default function Page() {
  return <EnquiriesView />;
}
