/**
 * Converts the FAQ in lib/content.ts (structured blocks) into the shape stored
 * in the database (Markdown answers). Used for the seed migration
 * (scripts/generate-faq-seed.mts) and as the fallback when the database isn't
 * configured, so /faq renders the same way either way.
 *
 * No path aliases and type-only imports, so Node can run it directly.
 */
import type { FaqBlock, FaqCategory, FaqLink } from "../content";
import type { FaqData } from "./types";

/** Escapes characters Markdown would otherwise treat as syntax. */
export function escapeMd(text: string): string {
  return text.replace(/([\\`*_[\]<>])/g, "\\$1").replace(/^(\s*)([#>+-]|\d+[.)])(\s)/, "$1\\$2$3");
}

const link = (l: FaqLink) => `[${escapeMd(l.text)}](${l.href})`;

export function blocksToMarkdown(blocks: readonly FaqBlock[]): string {
  return blocks
    .map((b) =>
      b.type === "p"
        ? b.parts.map((part) => (typeof part === "string" ? escapeMd(part) : link(part))).join("")
        : b.items
            .map((it) =>
              typeof it === "string"
                ? `- ${escapeMd(it)}`
                : [`- ${escapeMd(it.text)}`, ...it.sub.map((s) => `  - ${escapeMd(s)}`)].join("\n"),
            )
            .join("\n"),
    )
    .join("\n\n");
}

export function faqFromContent(categories: readonly FaqCategory[]): FaqData {
  return {
    categories: categories.map((c, ci) => ({
      id: c.id,
      label: c.label,
      sortOrder: ci,
      isPublished: true,
      items: c.items.map((it, ii) => ({
        id: it.id,
        categoryId: c.id,
        question: it.q,
        answerMd: blocksToMarkdown(it.a),
        sources: it.sources.map((s) => ({ text: s.text, href: s.href })),
        sortOrder: ii,
        isPublished: true,
        updatedAt: null,
      })),
    })),
  };
}
