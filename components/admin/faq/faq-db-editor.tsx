"use client";
import { useMemo, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, ExternalLink, Eye, EyeOff, Loader2, Plus, Save, Trash2, Undo2, X } from "lucide-react";
import { toast } from "sonner";
import { slugify } from "@/lib/articles/rules";
import { FAQ_LIMITS, faqProblems, type FaqDraftCategory, type FaqDraftItem } from "@/lib/faq/rules";
import { saveFaq } from "@/lib/admin/faq-actions";
import { cn } from "@/lib/admin/utils";
import { Markdown } from "@/app/_components/article/markdown";
import { Badge } from "@/components/admin/ui/badge";
import { Button } from "@/components/admin/ui/button";
import { Card } from "@/components/admin/ui/card";
import { Input } from "@/components/admin/ui/input";
import { Switch } from "@/components/admin/ui/switch";
import { Textarea } from "@/components/admin/ui/textarea";
import { PageHeader } from "@/components/admin/shared/page-header";
import { Field, useLeaveWarning, useSaveShortcut } from "@/components/admin/content/form";

const newId = (text: string) => `${slugify(text).slice(0, 50).replace(/-+$/, "") || "item"}-${Math.random().toString(36).slice(2, 6)}`;

function move<T>(list: T[], i: number, by: -1 | 1): T[] {
  const next = [...list];
  const [x] = next.splice(i, 1);
  next.splice(i + by, 0, x);
  return next;
}

/**
 * The /faq editor (saved in the database). Categories are the page's tabs; each
 * question has a Markdown answer with a preview in the site's style, optional
 * source links and a visibility switch. One Save writes everything.
 */
export function FaqDbEditor({ initial }: { initial: FaqDraftCategory[] }) {
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [tab, setTab] = useState(initial[0]?.id ?? "");
  const [openItem, setOpenItem] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(saved), [draft, saved]);
  const problems = useMemo(() => faqProblems(draft), [draft]);
  useLeaveWarning(dirty);

  const save = () => {
    if (problems.length) {
      toast.error("Fix these first", { description: problems.slice(0, 3).join(" ") });
      return;
    }
    start(async () => {
      const res = await saveFaq(draft);
      if (!res.ok) return void toast.error("Not saved", { description: res.error });
      setSaved(draft);
      toast.success("FAQ saved", { description: "/faq shows the changes now." });
    });
  };
  useSaveShortcut(dirty && !pending, save);

  const ci = Math.max(0, draft.findIndex((c) => c.id === tab));
  const cat = draft[ci];
  const setCat = (fn: (c: FaqDraftCategory) => FaqDraftCategory) => setDraft((d) => d.map((c, i) => (i === ci ? fn(c) : c)));
  const setItem = (id: string, fn: (it: FaqDraftItem) => FaqDraftItem) => setCat((c) => ({ ...c, items: c.items.map((it) => (it.id === id ? fn(it) : it)) }));
  const total = draft.reduce((n, c) => n + c.items.length, 0);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="FAQ"
        description={`${total} questions in ${draft.length} ${draft.length === 1 ? "category" : "categories"} · shown on /faq and sent to Google as FAQ data`}
        meta={dirty ? <Badge variant="warning" dot>Unsaved changes</Badge> : undefined}
        actions={
          <>
            <Button variant="outline" asChild>
              <a href="/faq" target="_blank" rel="noreferrer">
                <ExternalLink /> View page
              </a>
            </Button>
            {dirty && (
              <Button variant="outline" onClick={() => setDraft(saved)}>
                <Undo2 /> Discard
              </Button>
            )}
            <Button onClick={save} disabled={!dirty || pending} title="Save (⌘S)">
              {pending ? <Loader2 className="animate-spin" /> : <Save />} Save changes
            </Button>
          </>
        }
        className="mb-0"
      />

      {dirty && problems.length > 0 && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-800">
          <p className="font-medium">Before saving:</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {problems.slice(0, 6).map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {draft.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setTab(c.id)}
            aria-pressed={c.id === cat?.id}
            className={cn(
              "inline-flex h-9 items-center gap-2 rounded-xl border px-3 text-[13px] font-medium transition-colors",
              c.id === cat?.id ? "border-dark bg-dark text-white" : "border-border bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            {c.label || "Untitled"}
            <span className="text-[11px] opacity-70 tabular">{c.items.length}</span>
            {!c.isPublished && <EyeOff className="size-3.5" />}
          </button>
        ))}
        <Button
          variant="outline"
          size="sm"
          disabled={draft.length >= FAQ_LIMITS.categories}
          onClick={() => {
            const id = newId("category");
            setDraft((d) => [...d, { id, label: "New category", isPublished: true, items: [] }]);
            setTab(id);
          }}
        >
          <Plus /> Category
        </Button>
      </div>

      {cat ? (
        <>
          <Card className="grid gap-4 p-5 md:grid-cols-[1fr_auto] md:items-end">
            <Field label="Category name (tab label)" htmlFor="cat-label">
              <Input id="cat-label" value={cat.label} maxLength={FAQ_LIMITS.label} onChange={(e) => setCat((c) => ({ ...c, label: e.target.value }))} />
            </Field>
            <div className="flex flex-wrap items-center gap-2">
              <label className="mr-2 flex items-center gap-2 text-[13px]">
                <Switch checked={cat.isPublished} onCheckedChange={(v) => setCat((c) => ({ ...c, isPublished: v }))} /> Shown on /faq
              </label>
              <Button size="icon-sm" variant="ghost" disabled={ci === 0} onClick={() => setDraft((d) => move(d, ci, -1))} aria-label="Move category left">
                <ArrowUp className="-rotate-90" />
              </Button>
              <Button size="icon-sm" variant="ghost" disabled={ci === draft.length - 1} onClick={() => setDraft((d) => move(d, ci, 1))} aria-label="Move category right">
                <ArrowDown className="-rotate-90" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="text-red-600 hover:bg-red-50 hover:text-red-700"
                onClick={() => {
                  if (cat.items.length && !window.confirm(`Remove "${cat.label}" and its ${cat.items.length} questions? Nothing is deleted until you save.`)) return;
                  setDraft((d) => d.filter((_, i) => i !== ci));
                  setTab(draft[ci === 0 ? 1 : ci - 1]?.id ?? "");
                }}
              >
                <Trash2 /> Remove
              </Button>
            </div>
          </Card>

          <div className="space-y-3">
            {cat.items.map((it, ii) => {
              const open = openItem === it.id;
              return (
                <Card key={it.id} className={cn("overflow-hidden", !it.isPublished && "opacity-70")}>
                  <div className="flex items-center gap-2 px-4 py-3">
                    <button type="button" onClick={() => setOpenItem(open ? null : it.id)} className="flex min-w-0 flex-1 items-center gap-2 text-left" aria-expanded={open}>
                      {open ? <ChevronDown className="size-4 shrink-0" /> : <ChevronRight className="size-4 shrink-0" />}
                      <span className="truncate text-[14px] font-medium">{it.question || "New question"}</span>
                      {!it.isPublished && <Badge variant="secondary">Hidden</Badge>}
                    </button>
                    <Button size="icon-sm" variant="ghost" onClick={() => setItem(it.id, (x) => ({ ...x, isPublished: !x.isPublished }))} aria-label={it.isPublished ? "Hide on /faq" : "Show on /faq"} title={it.isPublished ? "Hide on /faq" : "Show on /faq"}>
                      {it.isPublished ? <Eye /> : <EyeOff />}
                    </Button>
                    <Button size="icon-sm" variant="ghost" disabled={ii === 0} onClick={() => setCat((c) => ({ ...c, items: move(c.items, ii, -1) }))} aria-label="Move up">
                      <ArrowUp />
                    </Button>
                    <Button size="icon-sm" variant="ghost" disabled={ii === cat.items.length - 1} onClick={() => setCat((c) => ({ ...c, items: move(c.items, ii, 1) }))} aria-label="Move down">
                      <ArrowDown />
                    </Button>
                    <Button size="icon-sm" variant="ghost" onClick={() => setCat((c) => ({ ...c, items: c.items.filter((x) => x.id !== it.id) }))} aria-label="Remove question">
                      <Trash2 />
                    </Button>
                  </div>
                  {open && <ItemEditor item={it} categories={draft} categoryId={cat.id} onChange={(fn) => setItem(it.id, fn)} onMove={(to) => {
                    setDraft((d) => d.map((c) => (c.id === cat.id ? { ...c, items: c.items.filter((x) => x.id !== it.id) } : c.id === to ? { ...c, items: [...c.items, it] } : c)));
                    setTab(to);
                  }} />}
                </Card>
              );
            })}
            <Button
              variant="outline"
              onClick={() => {
                const id = newId("question");
                setCat((c) => ({ ...c, items: [...c.items, { id, question: "", answerMd: "", sources: [], isPublished: true }] }));
                setOpenItem(id);
              }}
            >
              <Plus /> Add question
            </Button>
          </div>
        </>
      ) : (
        <p className="text-[13px] text-muted-foreground">No categories yet: add one to start.</p>
      )}
    </div>
  );
}

function ItemEditor({
  item,
  categories,
  categoryId,
  onChange,
  onMove,
}: {
  item: FaqDraftItem;
  categories: FaqDraftCategory[];
  categoryId: string;
  onChange: (fn: (it: FaqDraftItem) => FaqDraftItem) => void;
  onMove: (categoryId: string) => void;
}) {
  return (
    <div className="grid gap-5 border-t border-border p-4 xl:grid-cols-2">
      <div className="space-y-4">
        <Field label="Question" htmlFor={`q-${item.id}`}>
          <Input id={`q-${item.id}`} value={item.question} maxLength={FAQ_LIMITS.question} onChange={(e) => onChange((x) => ({ ...x, question: e.target.value }))} />
        </Field>
        <Field label="Answer (Markdown)" htmlFor={`a-${item.id}`} hint="Paragraphs, - bullet lists (indent two spaces for sub-points), **bold**, [links](/fest). A paragraph starting “R1.” gets the requirement tag.">
          <Textarea id={`a-${item.id}`} rows={10} value={item.answerMd} maxLength={FAQ_LIMITS.answer} onChange={(e) => onChange((x) => ({ ...x, answerMd: e.target.value }))} className="font-mono text-[13px]" />
        </Field>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700">Sources</span>
            <Button size="xs" variant="outline" disabled={item.sources.length >= FAQ_LIMITS.sources} onClick={() => onChange((x) => ({ ...x, sources: [...x.sources, { text: "", href: "https://" }] }))}>
              <Plus /> Source
            </Button>
          </div>
          {item.sources.map((s, si) => (
            <div key={si} className="flex gap-2">
              <Input value={s.text} maxLength={FAQ_LIMITS.sourceText} placeholder="Label, e.g. NERC BAL-007-1" onChange={(e) => onChange((x) => ({ ...x, sources: x.sources.map((y, j) => (j === si ? { ...y, text: e.target.value } : y)) }))} aria-label="Source label" />
              <Input value={s.href} maxLength={FAQ_LIMITS.sourceHref} placeholder="https://…" onChange={(e) => onChange((x) => ({ ...x, sources: x.sources.map((y, j) => (j === si ? { ...y, href: e.target.value } : y)) }))} aria-label="Source address" />
              <Button size="icon" variant="ghost" onClick={() => onChange((x) => ({ ...x, sources: x.sources.filter((_, j) => j !== si) }))} aria-label="Remove source">
                <X />
              </Button>
            </div>
          ))}
        </div>
        {categories.length > 1 && (
          <Field label="Category">
            <select
              value={categoryId}
              onChange={(e) => onMove(e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm"
              aria-label="Move to category"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label || "Untitled"}
                </option>
              ))}
            </select>
          </Field>
        )}
      </div>
      <div className="rounded-xl bg-[#f8f9f7] p-5">
        <p className="mb-3 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Preview (text only: on /faq it takes the page&apos;s style)</p>
        <p className="mb-3 text-[20px] font-light leading-tight text-[#12160a]" style={{ fontFamily: "var(--font-dosis), sans-serif" }}>
          {item.question || "Question"}
        </p>
        {item.answerMd.trim() ? <Markdown className="text-[15px]">{item.answerMd}</Markdown> : <p className="text-[13px] text-muted-foreground">The answer appears here.</p>}
        {item.sources.some((s) => s.text) && (
          <div className="mt-4 flex flex-wrap gap-2">
            {item.sources
              .filter((s) => s.text)
              .map((s, i) => (
                <span key={i} className="rounded-full px-3 py-1.5 text-[11px] uppercase tracking-wider ring-1 ring-zinc-300">
                  {s.text} ↗
                </span>
              ))}
          </div>
        )}
      </div>
    </div>
  );
}
