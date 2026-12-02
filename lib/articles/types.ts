import type { ArticleFaqItem } from "./rules";

export type Article = {
  id: string;
  slug: string;
  title: string;
  targetKeyword: string | null;
  metaTitle: string | null;
  metaDescription: string | null;
  excerpt: string | null;
  bodyMd: string;
  coverImageUrl: string | null;
  coverImageAlt: string | null;
  authorName: string;
  faq: ArticleFaqItem[];
  status: "draft" | "published";
  publishedAt: string | null;
  updatedAt: string;
  createdAt: string;
};

export type ArticleRow = {
  id: string;
  slug: string;
  title: string;
  target_keyword: string | null;
  meta_title: string | null;
  meta_description: string | null;
  excerpt: string | null;
  body_md: string;
  cover_image_url: string | null;
  cover_image_alt: string | null;
  author_name: string;
  faq: unknown;
  status: string;
  published_at: string | null;
  updated_at: string;
  created_at: string;
};

export const ARTICLE_COLUMNS =
  "id, slug, title, target_keyword, meta_title, meta_description, excerpt, body_md, cover_image_url, cover_image_alt, author_name, faq, status, published_at, updated_at, created_at";

function faqOf(value: unknown): ArticleFaqItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((x): x is { q: unknown; a: unknown } => !!x && typeof x === "object")
    .map((x) => ({ q: String(x.q ?? ""), a: String(x.a ?? "") }))
    .filter((x) => x.q && x.a);
}

export function toArticle(r: ArticleRow): Article {
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    targetKeyword: r.target_keyword,
    metaTitle: r.meta_title,
    metaDescription: r.meta_description,
    excerpt: r.excerpt,
    bodyMd: r.body_md,
    coverImageUrl: r.cover_image_url,
    coverImageAlt: r.cover_image_alt,
    authorName: r.author_name,
    faq: faqOf(r.faq),
    status: r.status === "published" ? "published" : "draft",
    publishedAt: r.published_at,
    updatedAt: r.updated_at,
    createdAt: r.created_at,
  };
}

/** Cache tags for on-demand revalidation (see lib/articles/public.ts). */
export const TAGS = {
  articles: "articles",
  article: (slug: string) => `article:${slug}`,
  redirects: "redirects",
} as const;
