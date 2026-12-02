import "server-only";
import { serverClient } from "@/lib/supabase/server";
import { ARTICLE_COLUMNS, toArticle, type Article, type ArticleRow } from "@/lib/articles/types";
import { requireAdmin } from "./auth";

/** Admin reads (drafts included). Uncached: always the latest rows, through the admin's own session and RLS. */

export type ArticleListItem = Pick<Article, "id" | "slug" | "title" | "status" | "publishedAt" | "updatedAt" | "targetKeyword">;

export async function listArticles(): Promise<ArticleListItem[]> {
  await requireAdmin();
  const db = await serverClient();
  const { data, error } = await db
    .from("articles")
    .select("id, slug, title, status, published_at, updated_at, target_keyword")
    .order("updated_at", { ascending: false });
  if (error) throw new Error(`Couldn't load articles: ${error.message}`);
  return (data ?? []).map((r) => ({
    id: r.id,
    slug: r.slug,
    title: r.title,
    status: r.status === "published" ? "published" : "draft",
    publishedAt: r.published_at,
    updatedAt: r.updated_at,
    targetKeyword: r.target_keyword,
  }));
}

export async function getArticle(id: string): Promise<Article | null> {
  await requireAdmin();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = await serverClient();
  const { data, error } = await db.from("articles").select(ARTICLE_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw new Error(`Couldn't load the article: ${error.message}`);
  return data ? toArticle(data as ArticleRow) : null;
}
