import { SITE } from "@/lib/content";
import { stripSize } from "./images";
import type { Article } from "./types";

/** JSON for a <script type="application/ld+json">, with "<" escaped so the text can't close the tag. */
export function jsonLdString(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function articleJsonLd(a: Article) {
  const url = `${SITE.url}/${a.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: a.title,
    description: a.metaDescription || a.excerpt || undefined,
    image: a.coverImageUrl ? [stripSize(a.coverImageUrl)] : [`${SITE.url}/images/og.jpg`],
    datePublished: a.publishedAt ?? undefined,
    dateModified: a.updatedAt,
    author: { "@type": "Person", name: a.authorName },
    publisher: {
      "@type": "Organization",
      name: SITE.name,
      url: SITE.url,
      logo: { "@type": "ImageObject", url: `${SITE.url}/icon.png` },
    },
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    url,
  };
}

/** FAQPage data from question/answer pairs (answers as plain text or Markdown). */
export function faqJsonLd(items: { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}
