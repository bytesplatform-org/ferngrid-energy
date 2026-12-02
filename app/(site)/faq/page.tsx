import type { Metadata } from "next";
import { FAQ } from "@/lib/content";
import { getFaq, markdownToText } from "@/lib/faq/public";
import { faqJsonLd, jsonLdString } from "@/lib/articles/jsonld";
import { pageMetadata } from "@/lib/seo/public";
import { FaqAnswer } from "@/app/_components/faq/faq-answer";
import { FaqHero } from "@/app/_components/faq/faq-hero";
import { FaqList, type FaqListCategory } from "@/app/_components/faq/faq-list";
import { Footer } from "@/app/_components/footer";

/** Title and description from Page SEO in the admin; the copy in code is the fallback. */
export function generateMetadata(): Promise<Metadata> {
  return pageMetadata("/faq", {
    title: "FAQ",
    // verbatim: the first answer on the page
    description: (FAQ.categories[0].items[0].a[0] as { parts: readonly string[] }).parts[0],
  });
}

/**
 * Questions and answers from the database (edited in the admin under FAQ), or
 * the copy in lib/content.ts when the database isn't connected. Answers are
 * rendered here on the server, so every answer is in the page's HTML.
 */
export default async function FaqPage() {
  const data = await getFaq();
  const categories: FaqListCategory[] = data.categories.map((c) => ({
    id: c.id,
    label: c.label,
    items: c.items.map((it) => ({
      id: it.id,
      q: it.question,
      text: markdownToText(it.answerMd),
      answer: <FaqAnswer markdown={it.answerMd} sources={it.sources} />,
    })),
  }));
  const all = categories.flatMap((c) => c.items.map((it) => ({ ...it, category: c.id })));

  return (
    <>
      {all.length > 0 && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(faqJsonLd(all.map((it) => ({ q: it.q, a: it.text })))) }} />
      )}
      <main id="main" className="overflow-x-clip">
        <FaqHero questions={all.map((it) => ({ id: it.id, category: it.category, q: it.q }))} categoryLabels={categories.map((c) => c.label)} />
        <FaqList categories={categories} />
      </main>
      <Footer />
    </>
  );
}
