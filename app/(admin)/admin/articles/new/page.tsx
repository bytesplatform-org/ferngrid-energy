import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/admin/shared/page-skeleton";
import { ArticleEditor } from "@/components/admin/articles/article-editor";
import { requireAdmin } from "@/lib/admin/auth";

export const metadata: Metadata = { title: "New article" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NewArticle />
    </Suspense>
  );
}

async function NewArticle() {
  await requireAdmin();
  return <ArticleEditor article={null} />;
}
