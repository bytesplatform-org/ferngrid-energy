import "server-only";
import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { SITE } from "@/lib/content";
import { publicClient } from "@/lib/supabase/public";

export const PAGE_SEO_TAG = "page-seo";

export type PageSeo = { path: string; metaTitle: string | null; metaDescription: string | null; targetKeyword: string | null; ogImageUrl: string | null };

/** Title, description and share image for a core page, as set in the admin (Page SEO). Null if not set or no database. */
export async function getPageSeo(path: string): Promise<PageSeo | null> {
  "use cache";
  cacheLife("max");
  cacheTag(PAGE_SEO_TAG);
  const db = publicClient();
  if (!db) return null;
  const { data, error } = await db.from("page_seo").select("path, meta_title, meta_description, target_keyword, og_image_url").eq("path", path).maybeSingle();
  if (error) throw new Error(`Couldn't load SEO for ${path}: ${error.message}`);
  if (!data) return null;
  return {
    path: data.path,
    metaTitle: data.meta_title,
    metaDescription: data.meta_description,
    targetKeyword: data.target_keyword,
    ogImageUrl: data.og_image_url,
  };
}

const DEFAULT_OG = { url: "/images/og.jpg", width: 1200, height: 630, alt: "Wind turbines along a snow-covered ridge" };

/**
 * Metadata for one of the six core pages: the admin's values from page_seo when
 * set, otherwise the page's own fallback (the copy in code). The canonical is
 * always the page's own path and isn't editable.
 */
export async function pageMetadata(path: string, fallback: { title: string; description: string; absoluteTitle?: boolean }): Promise<Metadata> {
  const seo = await getPageSeo(path);
  const custom = seo?.metaTitle?.trim();
  const fullTitle = custom || (fallback.absoluteTitle ? fallback.title : `${fallback.title} | ${SITE.name}`);
  const description = seo?.metaDescription?.trim() || fallback.description;
  const image = seo?.ogImageUrl ? { url: seo.ogImageUrl.replace(/#\d+x\d+$/, "") } : DEFAULT_OG;
  return {
    title: { absolute: fullTitle },
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", siteName: SITE.name, url: path, title: fullTitle, description, images: [image] },
    twitter: { card: "summary_large_image", title: fullTitle, description, images: [image.url] },
  };
}
