/**
 * Article rules shared by the editor (live warnings) and the server (the same
 * checks again before saving). No server-only imports.
 */

export const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const SLUG_MAX = 100;

/** Paths the site already uses: an article can't take them. */
export const RESERVED_SLUGS = new Set([
  "about",
  "about-us",
  "admin",
  "admin-login",
  "api",
  "blog",
  "contact",
  "contact-us",
  "faq",
  "fest",
  "nerc-bal-007-1",
  "robots.txt",
  "sitemap.xml",
  "icon",
  "apple-icon",
  "images",
  "hero",
  "client-sent",
  "_next",
]);

export const META_TITLE_MAX = 60;
export const META_DESC_MIN = 120;
export const META_DESC_MAX = 155;

export const LIMITS = {
  title: 200,
  targetKeyword: 120,
  metaTitle: 120,
  metaDescription: 320,
  excerpt: 600,
  body: 200_000,
  coverAlt: 300,
  author: 120,
  faqItems: 30,
  faqQuestion: 300,
  faqAnswer: 5000,
} as const;

/** "BAL-007-1: What's New?" → "bal-007-1-whats-new" */
export function slugify(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SLUG_MAX)
    .replace(/-+$/, "");
}

export function slugProblem(slug: string): string | null {
  if (!slug) return "Add a slug: it's the article's URL.";
  if (slug.length > SLUG_MAX) return `Keep the slug under ${SLUG_MAX} characters.`;
  if (!SLUG_RE.test(slug)) return "Use lowercase letters, numbers and single hyphens only (for example bal-007-1-canada).";
  if (RESERVED_SLUGS.has(slug)) return `/${slug} is already a page on the site.`;
  return null;
}

/** Character-count hint for the meta title. */
export function metaTitleHint(value: string): { tone: "ok" | "warn"; text: string } {
  const n = value.trim().length;
  if (!n) return { tone: "warn", text: "Empty: the article title is used instead." };
  if (n > META_TITLE_MAX) return { tone: "warn", text: `${n} characters: Google usually cuts titles after about ${META_TITLE_MAX}.` };
  return { tone: "ok", text: `${n}/${META_TITLE_MAX} characters` };
}

/** Character-count hint for the meta description. */
export function metaDescriptionHint(value: string): { tone: "ok" | "warn"; text: string } {
  const n = value.trim().length;
  if (!n) return { tone: "warn", text: "Empty: Google will pick text from the page instead." };
  if (n < META_DESC_MIN) return { tone: "warn", text: `${n} characters: aim for ${META_DESC_MIN}–${META_DESC_MAX}.` };
  if (n > META_DESC_MAX) return { tone: "warn", text: `${n} characters: Google usually cuts descriptions after about ${META_DESC_MAX}.` };
  return { tone: "ok", text: `${n} characters (${META_DESC_MIN}–${META_DESC_MAX})` };
}

/** Markdown lines that are level-1 headings ("# Title" or a "===" underline), ignoring code blocks. */
export function bodyH1Count(md: string): number {
  let inFence = false;
  let count = 0;
  const lines = md.split(/\r?\n/);
  lines.forEach((line, i) => {
    if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
    if (inFence) return;
    if (/^ {0,3}#(\s|$)/.test(line)) count++;
    else if (i > 0 && /^ {0,3}=+\s*$/.test(line) && lines[i - 1].trim()) count++;
  });
  return count;
}

export type ArticleFaqItem = { q: string; a: string };

export type ArticleInput = {
  id: string | null;
  title: string;
  slug: string;
  targetKeyword: string;
  metaTitle: string;
  metaDescription: string;
  excerpt: string;
  bodyMd: string;
  coverImageUrl: string;
  coverImageAlt: string;
  authorName: string;
  faq: ArticleFaqItem[];
  status: "draft" | "published";
  /** yyyy-mm-dd; empty = today when publishing */
  publishedAt: string;
};

export type ArticleErrors = Partial<Record<keyof ArticleInput | "faqItem", string>>;

/** Blocking problems: the server refuses to save while any remain. */
export function articleErrors(a: ArticleInput): ArticleErrors {
  const e: ArticleErrors = {};
  if (!a.title.trim()) e.title = "Add a title: it's the page's H1.";
  else if (a.title.length > LIMITS.title) e.title = `Keep the title under ${LIMITS.title} characters.`;
  const slug = slugProblem(a.slug);
  if (slug) e.slug = slug;
  if (a.coverImageUrl.trim() && !a.coverImageAlt.trim()) e.coverImageAlt = "Describe the cover image: alt text is required.";
  if (a.coverImageUrl.trim() && !/^https:\/\/|^\//.test(a.coverImageUrl.trim())) e.coverImageUrl = "Use an https:// address or a path on this site.";
  if (bodyH1Count(a.bodyMd) > 0) e.bodyMd = "The title is the page's only H1: start body headings at ## (H2).";
  if (a.bodyMd.length > LIMITS.body) e.bodyMd = "The body is too long.";
  if (a.faq.length > LIMITS.faqItems) e.faqItem = `At most ${LIMITS.faqItems} FAQ questions.`;
  else if (a.faq.some((f) => !f.q.trim() || !f.a.trim())) e.faqItem = "Every FAQ question needs both a question and an answer (or remove it).";
  if (a.publishedAt && !/^\d{4}-\d{2}-\d{2}$/.test(a.publishedAt)) e.publishedAt = "Use a valid date.";
  if (a.status === "published" && !a.excerpt.trim() && !a.metaDescription.trim()) {
    e.metaDescription = "Add a meta description (or an excerpt) before publishing.";
  }
  const tooLong = (k: "targetKeyword" | "metaTitle" | "metaDescription" | "excerpt" | "coverImageAlt", max: number) => {
    if (a[k].length > max) e[k] = `Keep this under ${max} characters.`;
  };
  tooLong("targetKeyword", LIMITS.targetKeyword);
  tooLong("metaTitle", LIMITS.metaTitle);
  tooLong("metaDescription", LIMITS.metaDescription);
  tooLong("excerpt", LIMITS.excerpt);
  tooLong("coverImageAlt", LIMITS.coverAlt);
  return e;
}

/** Non-blocking SEO advice shown beside the editor. */
export function articleWarnings(a: ArticleInput): string[] {
  const w: string[] = [];
  const kw = a.targetKeyword.trim().toLowerCase();
  if (!kw) w.push("No target keyword set.");
  else {
    if (!a.title.toLowerCase().includes(kw) && !a.metaTitle.toLowerCase().includes(kw)) w.push("The target keyword isn't in the title or meta title.");
    if (!a.metaDescription.toLowerCase().includes(kw)) w.push("The target keyword isn't in the meta description.");
    if (!a.bodyMd.toLowerCase().includes(kw)) w.push("The target keyword doesn't appear in the body.");
  }
  if (!/^ {0,3}##\s/m.test(a.bodyMd)) w.push("No H2 headings yet: break the body into sections with ##.");
  if (!a.coverImageUrl.trim()) w.push("No cover image: social shares will use the site's default image.");
  if (!/\]\(\/(contact|fest)\)/.test(a.bodyMd)) w.push("No link to /contact or /fest in the body: give readers a next step.");
  return w;
}

/** Rough reading time in minutes (200 words a minute). */
export function readingMinutes(md: string): number {
  const words = md.replace(/[#>*_`[\]()!-]/g, " ").split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}
