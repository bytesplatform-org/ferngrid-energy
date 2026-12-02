import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { FAQ } from "@/lib/content";
import { publicClient } from "@/lib/supabase/public";
import { faqFromContent } from "./from-content";
import type { FaqData, FaqSource } from "./types";

export const FAQ_TAG = "faq";

const sourcesOf = (v: unknown): FaqSource[] =>
  Array.isArray(v)
    ? v
        .filter((s): s is { text: unknown; href: unknown } => !!s && typeof s === "object")
        .map((s) => ({ text: String(s.text ?? ""), href: String(s.href ?? "") }))
        .filter((s) => s.text && /^(https?:\/\/|\/)/.test(s.href))
    : [];

/**
 * The published FAQ for /faq, cached until the admin saves the FAQ
 * (updateTag(FAQ_TAG)). Without a database connection it falls back to the
 * client's FAQ in lib/content.ts, so the page always renders.
 */
export async function getFaq(): Promise<FaqData> {
  "use cache";
  cacheLife("max");
  cacheTag(FAQ_TAG);
  const db = publicClient();
  if (!db) return faqFromContent(FAQ.categories);

  const [cats, items] = await Promise.all([
    db.from("faq_categories").select("id, label, sort_order, is_published").eq("is_published", true).order("sort_order"),
    db.from("faq_items").select("id, category_id, question, answer_md, sources, sort_order, is_published, updated_at").eq("is_published", true).order("sort_order"),
  ]);
  if (cats.error) throw new Error(`Couldn't load FAQ categories: ${cats.error.message}`);
  if (items.error) throw new Error(`Couldn't load FAQ items: ${items.error.message}`);

  return {
    categories: (cats.data ?? [])
      .map((c) => ({
        id: c.id,
        label: c.label,
        sortOrder: c.sort_order,
        isPublished: c.is_published,
        items: (items.data ?? [])
          .filter((it) => it.category_id === c.id)
          .map((it) => ({
            id: it.id,
            categoryId: it.category_id,
            question: it.question,
            answerMd: it.answer_md,
            sources: sourcesOf(it.sources),
            sortOrder: it.sort_order,
            isPublished: it.is_published,
            updatedAt: it.updated_at,
          })),
      }))
      .filter((c) => c.items.length > 0),
  };
}

/** Plain text of a Markdown answer (for search and the FAQPage structured data). */
export function markdownToText(md: string): string {
  return md
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s*(?:[-*+]|\d+[.)])\s+/gm, "")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/(\*\*|__|\*|_|`)/g, "")
    .replace(/\\([\\`*_[\]<>#+\-.!()])/g, "$1")
    .replace(/\s*\n\s*/g, " ")
    .trim();
}
