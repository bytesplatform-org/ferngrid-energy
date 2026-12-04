import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { publicClient } from "@/lib/supabase/public";
import { readingMinutes } from "./rules";
import { ARTICLE_COLUMNS, TAGS, toArticle, type Article, type ArticleRow } from "./types";

/**
 * Cached reads for the public article pages, the sitemap and redirects. They
 * use the anonymous client, so Row Level Security only returns published
 * articles. Saving in the admin calls updateTag() on these tags, so pages and
 * the sitemap update without a redeploy.
 *
 * Errors throw instead of caching an empty result: a failed regeneration keeps
 * serving the last good page rather than replacing it with a 404.
 */

export async function getPublishedArticle(slug: string): Promise<Article | null> {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.articles, TAGS.article(slug));
  const db = publicClient();
  if (!db) return null;
  const { data, error } = await db.from("articles").select(ARTICLE_COLUMNS).eq("slug", slug).eq("status", "published").maybeSingle();
  if (error) throw new Error(`Couldn't load article "${slug}": ${error.message}`);
  return data ? toArticle(data as ArticleRow) : null;
}

export type ArticleSummary = Pick<Article, "slug" | "title" | "excerpt" | "publishedAt" | "updatedAt" | "coverImageUrl" | "coverImageAlt"> & {
  /** Rough reading time, worked out from the body (which isn't sent with the summary). */
  readingMinutes: number;
};

export async function listPublishedArticles(): Promise<ArticleSummary[]> {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.articles);
  const db = publicClient();
  if (!db) return [];
  const { data, error } = await db
    .from("articles")
    .select("slug, title, excerpt, body_md, published_at, updated_at, cover_image_url, cover_image_alt")
    .eq("status", "published")
    .order("published_at", { ascending: false });
  if (error) throw new Error(`Couldn't list articles: ${error.message}`);
  return (data ?? []).map((r) => ({
    slug: r.slug,
    title: r.title,
    excerpt: r.excerpt,
    publishedAt: r.published_at,
    updatedAt: r.updated_at,
    coverImageUrl: r.cover_image_url,
    coverImageAlt: r.cover_image_alt,
    readingMinutes: readingMinutes(r.body_md ?? ""),
  }));
}

/** Where an old article path now lives (created when a published slug changes), or null. */
export async function getRedirect(path: string): Promise<string | null> {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.redirects);
  const db = publicClient();
  if (!db) return null;
  const { data, error } = await db.from("redirects").select("to_path").eq("from_path", path).maybeSingle();
  if (error) throw new Error(`Couldn't check redirects: ${error.message}`);
  return data?.to_path ?? null;
}
