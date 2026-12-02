"use server";

import { updateTag } from "next/cache";
import { serverClient } from "@/lib/supabase/server";
import { articleErrors, LIMITS, type ArticleInput } from "@/lib/articles/rules";
import { TAGS } from "@/lib/articles/types";
import { adminAction, type ActionResult } from "./auth";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

/** Rebuilds the input from untrusted client data: only known fields, strings only, capped lengths. */
function clean(raw: ArticleInput): ArticleInput {
  const faq = Array.isArray(raw?.faq) ? raw.faq.slice(0, LIMITS.faqItems + 1) : [];
  return {
    id: typeof raw?.id === "string" && UUID_RE.test(raw.id) ? raw.id : null,
    title: str(raw?.title, LIMITS.title + 1).trim(),
    slug: str(raw?.slug, 101).trim(),
    targetKeyword: str(raw?.targetKeyword, LIMITS.targetKeyword + 1).trim(),
    metaTitle: str(raw?.metaTitle, LIMITS.metaTitle + 1).trim(),
    metaDescription: str(raw?.metaDescription, LIMITS.metaDescription + 1).trim(),
    excerpt: str(raw?.excerpt, LIMITS.excerpt + 1).trim(),
    bodyMd: str(raw?.bodyMd, LIMITS.body + 1),
    coverImageUrl: str(raw?.coverImageUrl, 2000).trim(),
    coverImageAlt: str(raw?.coverImageAlt, LIMITS.coverAlt + 1).trim(),
    authorName: str(raw?.authorName, LIMITS.author).trim(),
    faq: faq.map((f) => ({ q: str(f?.q, LIMITS.faqQuestion).trim(), a: str(f?.a, LIMITS.faqAnswer).trim() })),
    status: raw?.status === "published" ? "published" : "draft",
    publishedAt: str(raw?.publishedAt, 10),
  };
}

const today = () => new Date().toISOString().slice(0, 10);

/** Expires the cached public pages, the sitemap and the redirect lookups that depend on these slugs. */
function expire(...slugs: string[]) {
  updateTag(TAGS.articles);
  updateTag(TAGS.redirects);
  for (const s of new Set(slugs)) updateTag(TAGS.article(s));
}

/**
 * Creates or updates an article. When a published article's slug changes, the
 * old URL gets a permanent redirect to the new one (and older redirects that
 * pointed at the old URL are moved along, so there are no chains).
 */
export async function saveArticle(raw: ArticleInput): Promise<ActionResult<{ id: string; slug: string }>> {
  return adminAction(null, async () => {
    const a = clean(raw);
    const errors = articleErrors(a);
    const first = Object.values(errors)[0];
    if (first) return { ok: false, error: first };

    const db = await serverClient();

    const { data: taken } = await db.from("articles").select("id").eq("slug", a.slug).maybeSingle();
    if (taken && taken.id !== a.id) return { ok: false, error: `Another article already uses /${a.slug}.` };

    let previous: { slug: string; status: string } | null = null;
    if (a.id) {
      const { data, error } = await db.from("articles").select("slug, status").eq("id", a.id).maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return { ok: false, error: "This article no longer exists. It may have been deleted." };
      previous = data;
    }

    const row = {
      slug: a.slug,
      title: a.title,
      target_keyword: a.targetKeyword || null,
      meta_title: a.metaTitle || null,
      meta_description: a.metaDescription || null,
      excerpt: a.excerpt || null,
      body_md: a.bodyMd,
      cover_image_url: a.coverImageUrl || null,
      cover_image_alt: a.coverImageUrl ? a.coverImageAlt : null,
      author_name: a.authorName || "FernGrid Energy",
      faq: a.faq,
      status: a.status,
      published_at: a.status === "published" ? a.publishedAt || today() : a.publishedAt || null,
    };

    const saved = a.id
      ? await db.from("articles").update(row).eq("id", a.id).select("id, slug").single()
      : await db.from("articles").insert(row).select("id, slug").single();
    if (saved.error) {
      if (saved.error.code === "23505") return { ok: false, error: `Another article already uses /${a.slug}.` };
      throw new Error(saved.error.message);
    }

    // The new address is a real page now: drop any redirect that would hijack it.
    await db.from("redirects").delete().eq("from_path", `/${a.slug}`);

    if (previous && previous.slug !== a.slug && previous.status === "published") {
      const from = `/${previous.slug}`;
      const to = `/${a.slug}`;
      const moved = await db.from("redirects").update({ to_path: to }).eq("to_path", from);
      if (moved.error) throw new Error(moved.error.message);
      const added = await db.from("redirects").upsert({ from_path: from, to_path: to });
      if (added.error) throw new Error(added.error.message);
    }

    expire(a.slug, ...(previous ? [previous.slug] : []));
    return { ok: true, data: { id: saved.data.id, slug: saved.data.slug } };
  });
}

/** Deletes an article and any redirects that led to it (they'd only end in a 404). */
export async function deleteArticle(id: string): Promise<ActionResult> {
  return adminAction(null, async () => {
    if (!UUID_RE.test(id)) return { ok: false, error: "Unknown article." };
    const db = await serverClient();
    const { data, error } = await db.from("articles").delete().eq("id", id).select("slug").maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return { ok: false, error: "This article was already deleted." };
    await db.from("redirects").delete().eq("to_path", `/${data.slug}`);
    expire(data.slug);
    return { ok: true };
  });
}
