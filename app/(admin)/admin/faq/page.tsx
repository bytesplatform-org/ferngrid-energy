import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/admin/shared/page-skeleton";
import { FaqDbEditor } from "@/components/admin/faq/faq-db-editor";
import { loadFaqForEditor } from "@/lib/admin/faq-data";

export const metadata: Metadata = { title: "FAQ" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Faq />
    </Suspense>
  );
}

async function Faq() {
  return <FaqDbEditor initial={await loadFaqForEditor()} />;
}
