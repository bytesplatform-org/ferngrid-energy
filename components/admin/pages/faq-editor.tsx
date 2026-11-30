"use client";
import { useEffect, useId, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ListPlus, Pilcrow, Plus, Trash2 } from "lucide-react";
import { PAGE_MEDIA } from "@/lib/admin/sections";
import { cn, type Path } from "@/lib/admin/utils";
import { EditorPage, SectionPanel, SectionTabs, useEditor } from "@/components/admin/editor/editor";
import { ObjectListField, SectionCard, SubItems, TextField } from "@/components/admin/editor/fields";
import { MediaGrid } from "@/components/admin/editor/media";
import { Button } from "@/components/admin/ui/button";
import { Input } from "@/components/admin/ui/input";
import { Label } from "@/components/admin/ui/label";
import { Textarea } from "@/components/admin/ui/textarea";

/** Editable mirrors of the FAQ types in lib/content.ts. */
type Link = { text: string; href: string };
type Part = string | Link;
type Para = { type: "p"; parts: Part[] };
type ListItem = string | { text: string; sub: string[] };
type List = { type: "list"; items: ListItem[] };
type Block = Para | List;
type Source = Link;
type FaqItem = { id: string; q: string; a: Block[]; sources: Source[] };

/* Paragraph text ⇄ parts. Inline links are written [text](url). */
const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;

function partsToText(parts: Part[]) {
  return parts.map((p) => (typeof p === "string" ? p : `[${p.text}](${p.href})`)).join("");
}

function textToParts(text: string): Part[] {
  const out: Part[] = [];
  let last = 0;
  for (const m of text.matchAll(LINK)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push({ text: m[1], href: m[2] });
    last = m.index + m[0].length;
  }
  if (last < text.length || out.length === 0) out.push(text.slice(last));
  return out;
}

const newQuestion = (): FaqItem => ({
  id: `q-${Date.now().toString(36)}`,
  q: "",
  a: [{ type: "p", parts: [""] }],
  sources: [],
});

export function FaqEditor() {
  return (
    <EditorPage page="faq" media={PAGE_MEDIA.faq}>
      <SectionTabs>
        <SectionPanel id="questions">
          <FocusQuestion />
          <SectionCard title="Page" description="FAQ · heading">
            <TextField label="Page title" path={["faq", "title"]} className="md:max-w-md" />
          </SectionCard>
          <FaqCategories />
        </SectionPanel>
        <SectionPanel id="media">
          <MediaGrid keys={PAGE_MEDIA.faq} />
        </SectionPanel>
      </SectionTabs>
    </EditorPage>
  );
}

function FaqCategories() {
  const { draft } = useEditor();
  const focus = useSearchParams().get("question");
  return (
    <>
      {draft.faq.categories.map((cat, ci) => (
        <SectionCard
          key={cat.id}
          title={cat.label || "Category"}
          description={`${cat.items.length} question${cat.items.length === 1 ? "" : "s"}`}
        >
          <TextField label="Category name" path={["faq", "categories", ci, "label"]} className="md:max-w-md" />
          <ObjectListField<FaqItem>
            key={focus ?? "all"}
            label="Questions"
            path={["faq", "categories", ci, "items"]}
            newItem={newQuestion}
            addLabel="Add question"
            collapsible
            itemKey={(item) => item.id}
            initiallyOpen={(item) => item.id === focus}
            itemTitle={(item, i) => (
              <span id={`faq-${item.id}`} className="scroll-mt-28">
                <span className="mr-2 text-muted-foreground tabular">{i + 1}.</span>
                {item.q || "New question"}
              </span>
            )}
            renderItem={(p) => <QuestionFields path={p} />}
          />
        </SectionCard>
      ))}
    </>
  );
}

/** ?question=<id> (from search): scroll to that question once. */
function FocusQuestion() {
  const id = useSearchParams().get("question");
  useEffect(() => {
    if (!id) return;
    const el = document.getElementById(`faq-${id}`);
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
    const box = el?.closest(".rounded-xl");
    box?.classList.add("ring-2", "ring-brand");
    const t = setTimeout(() => box?.classList.remove("ring-2", "ring-brand"), 2200);
    return () => clearTimeout(t);
  }, [id]);
  return null;
}

function QuestionFields({ path }: { path: Path }) {
  const { get, update } = useEditor();
  const blocks = (get([...path, "a"]) as Block[]) ?? [];
  const setBlocks = (next: Block[]) => update([...path, "a"], next);
  return (
    <>
      <TextField label="Question" path={[...path, "q"]} />
      <div className="space-y-2">
        <Label className="text-[13px]">Answer</Label>
        <div className="space-y-3">
          {blocks.map((b, bi) => (
            <div key={bi} className="group relative rounded-lg bg-zinc-50/80 p-3 pr-11">
              {b.type === "p" ? (
                <ParagraphBlock block={b} onChange={(nb) => setBlocks(blocks.map((x, j) => (j === bi ? nb : x)))} />
              ) : (
                <ListBlock block={b} onChange={(nb) => setBlocks(blocks.map((x, j) => (j === bi ? nb : x)))} />
              )}
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label="Remove block"
                className="absolute right-1.5 top-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                onClick={() => setBlocks(blocks.filter((_, j) => j !== bi))}
              >
                <Trash2 />
              </Button>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setBlocks([...blocks, { type: "p", parts: [""] }])}>
            <Pilcrow /> Add paragraph
          </Button>
          <Button variant="outline" size="sm" onClick={() => setBlocks([...blocks, { type: "list", items: [""] }])}>
            <ListPlus /> Add bullet list
          </Button>
        </div>
      </div>
      <ObjectListField<Source>
        label="Sources"
        path={[...path, "sources"]}
        newItem={() => ({ text: "", href: "https://" })}
        addLabel="Add source"
        itemTitle={(s) => s.text || "Source"}
        renderItem={(sp) => (
          <div className="grid gap-4 md:grid-cols-2">
            <TextField label="Link text" path={[...sp, "text"]} />
            <TextField label="URL" type="url" path={[...sp, "href"]} />
          </div>
        )}
      />
    </>
  );
}

function ParagraphBlock({ block, onChange }: { block: Para; onChange: (b: Para) => void }) {
  const id = useId();
  // Keep the raw text while typing so a half-written [link]( isn't mangled.
  const [text, setText] = useState(() => partsToText(block.parts));
  const [synced, setSynced] = useState(block);
  if (synced !== block && partsToText(block.parts) !== text) {
    setSynced(block);
    setText(partsToText(block.parts));
  }
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
        <Pilcrow className="size-3.5" /> Paragraph
      </Label>
      <Textarea
        id={id}
        rows={3}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          const next: Para = { type: "p", parts: textToParts(e.target.value) };
          setSynced(next);
          onChange(next);
        }}
        className="bg-card leading-relaxed"
      />
      <p className="text-[11px] text-muted-foreground">
        Links: <code className="rounded bg-muted px-1">[link text](/contact)</code>
      </p>
    </div>
  );
}

function ListBlock({ block, onChange }: { block: List; onChange: (b: List) => void }) {
  const items = block.items;
  const set = (next: ListItem[]) => onChange({ type: "list", items: next });
  const textOf = (it: ListItem) => (typeof it === "string" ? it : it.text);
  const subOf = (it: ListItem) => (typeof it === "string" ? null : it.sub);
  return (
    <div className="space-y-2">
      <Label className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
        <ListPlus className="size-3.5" /> Bullet list
      </Label>
      <ul className="space-y-2">
        {items.map((it, i) => {
          const sub = subOf(it);
          const setItem = (next: ListItem) => set(items.map((x, j) => (j === i ? next : x)));
          return (
            <li key={i} className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="size-1.5 shrink-0 rounded-full bg-zinc-400" />
                <Input
                  aria-label={`Bullet ${i + 1}`}
                  value={textOf(it)}
                  onChange={(e) => setItem(sub ? { text: e.target.value, sub } : e.target.value)}
                  className="h-9 flex-1 bg-card"
                />
                {!sub && (
                  <Button size="xs" variant="ghost" onClick={() => setItem({ text: textOf(it), sub: [""] })}>
                    <Plus /> Sub-points
                  </Button>
                )}
                <Button size="icon-sm" variant="ghost" aria-label="Remove bullet" className="text-zinc-400 hover:text-red-600" onClick={() => set(items.filter((_, j) => j !== i))}>
                  <Trash2 />
                </Button>
              </div>
              {sub && (
                <SubItems>
                  <div className="space-y-1.5">
                    {sub.map((s, k) => (
                      <div key={k} className="flex items-center gap-2">
                        <Input
                          aria-label={`Sub-point ${k + 1}`}
                          value={s}
                          onChange={(e) => setItem({ text: textOf(it), sub: sub.map((x, j) => (j === k ? e.target.value : x)) })}
                          className="h-8 flex-1 bg-card text-[13px]"
                        />
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label="Remove sub-point"
                          className="text-zinc-400 hover:text-red-600"
                          onClick={() => {
                            const rest = sub.filter((_, j) => j !== k);
                            setItem(rest.length ? { text: textOf(it), sub: rest } : textOf(it));
                          }}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    ))}
                    <Button size="xs" variant="ghost" onClick={() => setItem({ text: textOf(it), sub: [...sub, ""] })}>
                      <Plus /> Add sub-point
                    </Button>
                  </div>
                </SubItems>
              )}
            </li>
          );
        })}
      </ul>
      <Button size="xs" variant="outline" className={cn(items.length === 0 && "mt-1")} onClick={() => set([...items, ""])}>
        <Plus /> Add bullet
      </Button>
    </div>
  );
}
