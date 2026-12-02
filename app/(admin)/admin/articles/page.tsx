import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/admin/shared/page-skeleton";
import { ArticlesView } from "@/components/admin/articles/articles-view";
import { listArticles } from "@/lib/admin/article-data";

export const metadata: Metadata = { title: "Articles" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Articles />
    </Suspense>
  );
}

async function Articles() {
  return <ArticlesView articles={await listArticles()} />;
}
