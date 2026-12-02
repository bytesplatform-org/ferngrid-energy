import "server-only";
import { serverClient } from "@/lib/supabase/server";
import type { FaqDraftCategory } from "@/lib/faq/rules";
import { requireAdmin } from "./auth";

/** The whole FAQ for the editor, hidden questions and categories included. */
export async function loadFaqForEditor(): Promise<FaqDraftCategory[]> {
  await requireAdmin();
  const db = await serverClient();
  const [cats, items] = await Promise.all([
    db.from("faq_categories").select("id, label, sort_order, is_published").order("sort_order"),
    db.from("faq_items").select("id, category_id, question, answer_md, sources, sort_order, is_published").order("sort_order"),
  ]);
  if (cats.error) throw new Error(`Couldn't load the FAQ: ${cats.error.message}`);
  if (items.error) throw new Error(`Couldn't load the FAQ: ${items.error.message}`);
  return (cats.data ?? []).map((c) => ({
    id: c.id,
    label: c.label,
    isPublished: c.is_published,
    items: (items.data ?? [])
      .filter((it) => it.category_id === c.id)
      .map((it) => ({
        id: it.id,
        question: it.question,
        answerMd: it.answer_md,
        isPublished: it.is_published,
        sources: Array.isArray(it.sources) ? it.sources.map((s: { text?: unknown; href?: unknown }) => ({ text: String(s?.text ?? ""), href: String(s?.href ?? "") })) : [],
      })),
  }));
}
