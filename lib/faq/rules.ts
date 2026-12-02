import type { FaqSource } from "./types";

/** FAQ editor rules, shared by the editor and the server action. */
export const FAQ_LIMITS = { label: 60, question: 300, answer: 10_000, sources: 8, sourceText: 120, sourceHref: 500, categories: 12, items: 200 } as const;

export const FAQ_ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export type FaqDraftItem = { id: string; question: string; answerMd: string; sources: FaqSource[]; isPublished: boolean };
export type FaqDraftCategory = { id: string; label: string; isPublished: boolean; items: FaqDraftItem[] };

export function faqProblems(categories: FaqDraftCategory[]): string[] {
  const out: string[] = [];
  const ids = new Set<string>();
  if (categories.length > FAQ_LIMITS.categories) out.push(`At most ${FAQ_LIMITS.categories} categories.`);
  categories.forEach((c, ci) => {
    const where = c.label.trim() || `Category ${ci + 1}`;
    if (!c.label.trim()) out.push(`Category ${ci + 1} needs a name.`);
    if (!FAQ_ID_RE.test(c.id) || ids.has(`c:${c.id}`)) out.push(`"${where}" has an invalid id.`);
    ids.add(`c:${c.id}`);
    c.items.forEach((it, ii) => {
      const label = it.question.trim() ? `"${it.question.trim().slice(0, 40)}"` : `Question ${ii + 1} in ${where}`;
      if (!it.question.trim()) out.push(`${label} needs a question.`);
      if (!it.answerMd.trim()) out.push(`${label} needs an answer.`);
      if (it.question.length > FAQ_LIMITS.question || it.answerMd.length > FAQ_LIMITS.answer) out.push(`${label} is too long.`);
      if (!FAQ_ID_RE.test(it.id) || ids.has(`i:${it.id}`)) out.push(`${label} has an invalid id.`);
      ids.add(`i:${it.id}`);
      if (it.sources.length > FAQ_LIMITS.sources) out.push(`${label}: at most ${FAQ_LIMITS.sources} sources.`);
      it.sources.forEach((s) => {
        if (!s.text.trim() || !/^(https:\/\/|http:\/\/|\/)/.test(s.href.trim())) out.push(`${label}: each source needs a label and an address starting with https:// or /.`);
      });
    });
  });
  const items = categories.reduce((n, c) => n + c.items.length, 0);
  if (items > FAQ_LIMITS.items) out.push(`At most ${FAQ_LIMITS.items} questions.`);
  return [...new Set(out)];
}
