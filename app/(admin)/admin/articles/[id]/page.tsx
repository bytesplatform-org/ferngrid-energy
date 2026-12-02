import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PageSkeleton } from "@/components/admin/shared/page-skeleton";
import { ArticleEditor } from "@/components/admin/articles/article-editor";
import { getArticle } from "@/lib/admin/article-data";

export const metadata: Metadata = { title: "Edit article" };

export default function Page({ params }: PageProps<"/admin/articles/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <EditArticle params={params} />
    </Suspense>
  );
}

async function EditArticle({ params }: { params: PageProps<"/admin/articles/[id]">["params"] }) {
  const { id } = await params;
  const article = await getArticle(id);
  if (!article) notFound();
  return <ArticleEditor key={article.id + article.updatedAt} article={article} />;
}
