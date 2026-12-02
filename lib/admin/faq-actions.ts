"use server";

import { updateTag } from "next/cache";
import { serverClient } from "@/lib/supabase/server";
import { FAQ_TAG } from "@/lib/faq/public";
import { FAQ_LIMITS, faqProblems, type FaqDraftCategory } from "@/lib/faq/rules";
import { adminAction, type ActionResult } from "./auth";

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

function clean(raw: FaqDraftCategory[]): FaqDraftCategory[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, FAQ_LIMITS.categories + 1).map((c) => ({
    id: str(c?.id, 80),
    label: str(c?.label, FAQ_LIMITS.label).trim(),
    isPublished: c?.isPublished !== false,
    items: (Array.isArray(c?.items) ? c.items : []).slice(0, FAQ_LIMITS.items + 1).map((it) => ({
      id: str(it?.id, 80),
      question: str(it?.question, FAQ_LIMITS.question + 1).trim(),
      answerMd: str(it?.answerMd, FAQ_LIMITS.answer + 1).trim(),
      isPublished: it?.isPublished !== false,
      sources: (Array.isArray(it?.sources) ? it.sources : [])
        .slice(0, FAQ_LIMITS.sources + 1)
        .map((s) => ({ text: str(s?.text, FAQ_LIMITS.sourceText).trim(), href: str(s?.href, FAQ_LIMITS.sourceHref).trim() })),
    })),
  }));
}

/**
 * Saves the whole FAQ as shown in the editor: order, categories, questions,
 * answers, sources and visibility. Questions and categories removed in the
 * editor are deleted. /faq updates on the next visit.
 */
export async function saveFaq(raw: FaqDraftCategory[]): Promise<ActionResult> {
  return adminAction(null, async () => {
    const categories = clean(raw);
    const problems = faqProblems(categories);
    if (problems.length) return { ok: false, error: problems.slice(0, 3).join(" ") };

    const db = await serverClient();
    const catRows = categories.map((c, i) => ({ id: c.id, label: c.label, sort_order: i, is_published: c.isPublished }));
    const itemRows = categories.flatMap((c) =>
      c.items.map((it, i) => ({
        id: it.id,
        category_id: c.id,
        question: it.question,
        answer_md: it.answerMd,
        sources: it.sources,
        sort_order: i,
        is_published: it.isPublished,
      })),
    );

    const [existingCats, existingItems] = await Promise.all([db.from("faq_categories").select("id"), db.from("faq_items").select("id")]);
    if (existingCats.error) throw new Error(existingCats.error.message);
    if (existingItems.error) throw new Error(existingItems.error.message);

    if (catRows.length) {
      const { error } = await db.from("faq_categories").upsert(catRows);
      if (error) throw new Error(`Couldn't save categories: ${error.message}`);
    }
    if (itemRows.length) {
      const { error } = await db.from("faq_items").upsert(itemRows);
      if (error) throw new Error(`Couldn't save questions: ${error.message}`);
    }

    const keepItems = new Set(itemRows.map((r) => r.id));
    const goneItems = (existingItems.data ?? []).map((r) => r.id).filter((id) => !keepItems.has(id));
    if (goneItems.length) {
      const { error } = await db.from("faq_items").delete().in("id", goneItems);
      if (error) throw new Error(`Couldn't remove questions: ${error.message}`);
    }
    const keepCats = new Set(catRows.map((r) => r.id));
    const goneCats = (existingCats.data ?? []).map((r) => r.id).filter((id) => !keepCats.has(id));
    if (goneCats.length) {
      const { error } = await db.from("faq_categories").delete().in("id", goneCats);
      if (error) throw new Error(`Couldn't remove categories: ${error.message}`);
    }

    updateTag(FAQ_TAG);
    return { ok: true };
  });
}
