"use client";
import { useEffect, useRef, useState } from "react";
import { Bookmark, Code2, Loader2, Lock, Play, RotateCcw, Sparkles, Trash2, Type } from "lucide-react";
import { toast } from "sonner";
import { createTemplate, deleteTemplate, listTemplates, type DesignTemplate } from "@/lib/admin/template-actions";
import { cn, relativeTime } from "@/lib/admin/utils";
import {
  ANIM_PRESETS,
  BLOCK_TAGS,
  CSS_MAX,
  DEFAULT_ANIMATION,
  TAG_LABELS,
  blockId,
  cssProblem,
  htmlToText,
  pathKey,
  scopedCss,
  type BlockAnimation,
  type BlockStyle,
  type BlockTag,
} from "@/lib/site/style";
import { playPreset } from "@/app/_components/content/animate";
import { Badge } from "@/components/admin/ui/badge";
import { Button } from "@/components/admin/ui/button";
import { Input } from "@/components/admin/ui/input";
import { Label } from "@/components/admin/ui/label";
import { Select } from "@/components/admin/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/admin/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/admin/ui/tabs";
import { Textarea } from "@/components/admin/ui/textarea";
import { LockedPanel } from "@/components/admin/shell/plan";
import { useEditor, type OpenBlock } from "./editor";
import { RichText, textToHtml } from "./rich-text";

const DEFAULT_TAG = "default";

/** Ready-made CSS for the CSS tab (all pass cssProblem). */
const CSS_SNIPPETS = [
  { label: "Gradient text", css: "background: linear-gradient(90deg, #87a96b, #4a6438);\n-webkit-background-clip: text;\nbackground-clip: text;\ncolor: transparent;" },
  { label: "Spaced capitals", css: "text-transform: uppercase;\nletter-spacing: 0.12em;" },
  { label: "Fern underline", css: "text-decoration: underline;\ntext-decoration-color: #87a96b;\ntext-decoration-thickness: 3px;\ntext-underline-offset: 6px;" },
  { label: "Bold words in fern", css: "& strong, & b {\n  color: #87a96b;\n}" },
  { label: "Narrower column", css: "max-width: 32ch;" },
  { label: "Bigger on desktop", css: "@media (min-width: 1024px) {\n  font-size: 1.15em;\n}" },
];

/**
 * The format panel for one field, opened from its "Format" button: Docs-style
 * rich text and the HTML tag, a preset animation, CSS for this block only
 * (Platinum), and saved design templates. Changes go into the page's draft and
 * are published with the page's Save.
 */
export function BlockPanel({ block, onClose }: { block: OpenBlock | null; onClose: () => void }) {
  return (
    <Sheet open={!!block} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="max-w-2xl" aria-describedby={undefined}>
        {block && <PanelBody key={pathKey(block.path)} block={block} />}
      </SheetContent>
    </Sheet>
  );
}

function PanelBody({ block }: { block: OpenBlock }) {
  const { get, update, getStyle, setStyle, isLocked, textLocked, plan } = useEditor();
  const { path, label, multiline } = block;
  const style = getStyle(path) ?? {};
  const text = String(get(path) ?? "");
  const locked = isLocked(path) || textLocked;
  const [tab, setTab] = useState("text");
  // The editor is uncontrolled: it starts from the field's rich text (or its plain text).
  const [initialHtml] = useState(() => style.html ?? textToHtml(text));

  const patch = (p: Partial<BlockStyle>) => setStyle(path, { ...style, ...p, template: p.template ?? (("tag" in p || "anim" in p || "css" in p) ? undefined : style.template) });

  return (
    <>
      <SheetHeader>
        <SheetTitle className="flex items-center gap-2">
          <Type className="size-4 text-muted-foreground" /> Format: {label}
        </SheetTitle>
        <SheetDescription className="mt-1 text-[12px] text-muted-foreground">
          Style this text like a document, give it an animation or a tag. Changes are part of the page draft: use <b>Save changes</b> to publish them.
          {style.template && (
            <>
              {" "}
              <Badge variant="outline" className="ml-1">Template: {style.template}</Badge>
            </>
          )}
        </SheetDescription>
      </SheetHeader>

      <Tabs value={tab} onValueChange={setTab} className="flex min-h-0 flex-1 flex-col">
        <div className="border-b border-border px-6 pt-3">
          <TabsList>
            <TabsTrigger value="text">
              <Type /> Text
            </TabsTrigger>
            <TabsTrigger value="animation">
              <Sparkles /> Animation
            </TabsTrigger>
            <TabsTrigger value="css">
              {plan !== "platinum" ? <Lock className="opacity-60" /> : <Code2 />} CSS
            </TabsTrigger>
            <TabsTrigger value="templates">
              <Bookmark /> Templates
            </TabsTrigger>
          </TabsList>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          {locked && (
            <div className="mb-4 flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[12px] text-amber-900">
              <Lock className="size-3.5" /> This field can&apos;t be changed on your plan today.
            </div>
          )}

          <TabsContent value="text" className="mt-0 space-y-4" forceMount hidden={tab !== "text"}>
            <div className="space-y-1.5">
              <Label className="text-[12px] text-muted-foreground">Tag</Label>
              <Select
                value={style.tag ?? DEFAULT_TAG}
                onValueChange={(v) => patch({ tag: v === DEFAULT_TAG ? undefined : (v as BlockTag) })}
                disabled={locked}
                aria-label="HTML tag"
              >
                <option value={DEFAULT_TAG}>As designed (the section&apos;s own tag)</option>
                {BLOCK_TAGS.map((t) => (
                  <option key={t} value={t}>
                    {TAG_LABELS[t]} ({`<${t}>`})
                  </option>
                ))}
              </Select>
              <p className="text-[12px] text-muted-foreground">Changes the HTML element (for search engines and screen readers). Keep one H1 per page: the page title.</p>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[12px] text-muted-foreground">Text</Label>
              <RichText
                initialHtml={initialHtml}
                multiline={multiline}
                disabled={locked}
                onChange={(html, plain) => {
                  setStyle(path, { ...style, html: html ?? undefined });
                  update(path, html ? htmlToText(html) : plain);
                }}
              />
              <p className="text-[12px] text-muted-foreground">
                {style.html
                  ? "Formatted text replaces the section's built-in styling for this field. Clear all formatting to go back to it."
                  : "Plain text keeps the section's built-in look. Any formatting you add here is used on the website instead."}
              </p>
            </div>
          </TabsContent>

          <TabsContent value="animation" className="mt-0">
            <AnimationTab style={style} text={text} disabled={locked} onChange={(anim) => patch({ anim })} />
          </TabsContent>

          <TabsContent value="css" className="mt-0">
            <CssTab style={style} text={text} id={blockId(pathKey(path))} disabled={locked} onChange={(css) => patch({ css: css || undefined })} />
          </TabsContent>

          <TabsContent value="templates" className="mt-0">
            <TemplatesTab style={style} disabled={locked} onApply={(t) => applyTemplate(t, style, plan === "platinum", (s) => setStyle(path, s))} />
          </TabsContent>
        </div>
      </Tabs>

      <div className="flex items-center justify-between gap-3 border-t border-border px-6 py-3">
        <Button
          variant="ghost"
          size="sm"
          disabled={locked || !Object.keys(style).length}
          onClick={() => {
            setStyle(path, null);
            toast("Design removed", { description: "This field uses the section's built-in look again (the text is kept)." });
          }}
        >
          <RotateCcw /> Reset design
        </Button>
        <span className="truncate font-mono text-[11px] text-zinc-400">{pathKey(path)}</span>
      </div>
    </>
  );
}

function applyTemplate(t: DesignTemplate, current: BlockStyle, canCss: boolean, set: (s: BlockStyle) => void) {
  const css = canCss ? t.style.css : current.css;
  set({ ...current, tag: t.style.tag, anim: t.style.anim, css, template: t.name });
  if (t.style.css && !canCss) toast("Template applied without its CSS", { description: "Custom CSS is part of the Platinum plan." });
  else toast.success(`Applied "${t.name}"`);
}

/* ---- preview ----------------------------------------------------------------- */

function Preview({ style, text, anim, css, id, replay = 0 }: { style: BlockStyle; text: string; anim?: BlockAnimation; css?: string; id?: string; replay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current || !anim || anim.preset === "builtin" || anim.preset === "none") return;
    return playPreset(ref.current, anim, { preview: true });
  }, [anim, replay]);
  const body = style.html ?? textToHtml(text);
  const sweep = anim && (anim.preset === "highlight-sweep" || anim.preset === "underline-draw");
  const Tag = (style.tag ?? "div") as BlockTag;
  return (
    <div className="overflow-hidden rounded-xl border border-dashed border-zinc-300 bg-[#f8f9f7] p-6">
      {css && id && !cssProblem(css) && <style>{scopedCss(id, css)}</style>}
      <Tag
        key={replay}
        ref={ref as never}
        data-fgb={id}
        className="fg-rich text-[22px] leading-snug text-[#12160a]"
        style={{ fontFamily: "var(--font-inter), system-ui, sans-serif" }}
        dangerouslySetInnerHTML={{ __html: sweep ? `<span data-fg-sweep>${body}</span>` : body }}
      />
    </div>
  );
}

/* ---- animation ------------------------------------------------------------- */

function AnimationTab({ style, text, disabled, onChange }: { style: BlockStyle; text: string; disabled: boolean; onChange: (a: BlockAnimation | undefined) => void }) {
  const anim = style.anim ?? DEFAULT_ANIMATION;
  const [replay, setReplay] = useState(0);
  const set = (p: Partial<BlockAnimation>) => {
    const next = { ...anim, ...p };
    onChange(next.preset === "builtin" ? undefined : next);
    setReplay((r) => r + 1);
  };
  const split = anim.preset === "word-reveal" || anim.preset === "letter-cascade" || anim.preset === "typewriter";
  const custom = anim.preset !== "builtin" && anim.preset !== "none";
  return (
    <fieldset disabled={disabled} className="m-0 space-y-5 border-0 p-0">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {ANIM_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => set({ preset: p.id })}
            className={cn(
              "rounded-xl border border-border p-3 text-left transition-colors hover:border-zinc-300 hover:bg-zinc-50",
              anim.preset === p.id && "border-brand bg-primary-soft/60 hover:border-brand hover:bg-primary-soft/60",
            )}
          >
            <div className="text-[13px] font-medium">{p.label}</div>
            <div className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{p.hint}</div>
          </button>
        ))}
      </div>

      {custom && (
        <>
          <div className="flex items-center justify-between">
            <Label className="text-[12px] text-muted-foreground">Preview</Label>
            <Button size="sm" variant="outline" onClick={() => setReplay((r) => r + 1)}>
              <Play /> Replay
            </Button>
          </div>
          <Preview style={style} text={text} anim={anim} replay={replay} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Slider label="Duration" unit="s" min={0.2} max={3} step={0.1} value={anim.duration} onChange={(v) => set({ duration: v })} />
            <Slider label="Delay" unit="s" min={0} max={2} step={0.05} value={anim.delay} onChange={(v) => set({ delay: v })} />
            {split && <Slider label="Gap between words/letters" unit="s" min={0} max={0.3} step={0.01} value={anim.stagger} onChange={(v) => set({ stagger: v })} />}
            <div className="space-y-1.5">
              <Label className="text-[12px] text-muted-foreground">Starts</Label>
              <div className="flex gap-1 rounded-lg bg-zinc-100 p-1">
                {(
                  [
                    ["scroll", "When scrolled into view"],
                    ["load", "When the page opens"],
                  ] as const
                ).map(([v, l]) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => set({ trigger: v })}
                    className={cn("flex-1 rounded-md px-2 py-1.5 text-[12px]", anim.trigger === v ? "bg-white font-medium shadow-sm" : "text-muted-foreground")}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <p className="text-[12px] text-muted-foreground">Visitors who turn off animations in their system settings see the text without motion.</p>
        </>
      )}
    </fieldset>
  );
}

function Slider({ label, unit, min, max, step, value, onChange }: { label: string; unit: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label className="text-[12px] text-muted-foreground">{label}</Label>
        <span className="text-[12px] tabular">
          {value.toFixed(2).replace(/\.?0+$/, "") || "0"}
          {unit}
        </span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-[#4a6438]" />
    </div>
  );
}

/* ---- CSS ---------------------------------------------------------------- */

function CssTab({ style, text, id, disabled, onChange }: { style: BlockStyle; text: string; id: string; disabled: boolean; onChange: (css: string) => void }) {
  const { plan } = useEditor();
  const [css, setCss] = useState(style.css ?? "");
  const problem = css.trim() ? cssProblem(css) : null;
  const edit = (v: string) => {
    setCss(v);
    if (!cssProblem(v)) onChange(v.trim());
  };
  if (plan !== "platinum") {
    return (
      <div className="space-y-4">
        <LockedPanel title="Custom CSS">Write CSS for a single block, with a live preview. Part of the Platinum plan.</LockedPanel>
        {style.css && (
          <pre className="overflow-x-auto rounded-lg bg-zinc-50 p-3 font-mono text-[12px] text-zinc-600">{style.css}</pre>
        )}
      </div>
    );
  }
  return (
    <fieldset disabled={disabled} className="m-0 space-y-4 border-0 p-0">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label className="text-[12px] text-muted-foreground">CSS for this block only</Label>
          <span className="text-[11px] tabular text-muted-foreground">
            {css.length}/{CSS_MAX}
          </span>
        </div>
        <Textarea
          value={css}
          onChange={(e) => edit(e.target.value)}
          rows={8}
          spellCheck={false}
          placeholder={"color: #4a6438;\nletter-spacing: 0.02em;\n\n& strong {\n  color: #87a96b;\n}"}
          className={cn("bg-zinc-950 font-mono text-[12px] leading-relaxed text-zinc-100 placeholder:text-zinc-500", problem && "border-red-400")}
          aria-invalid={!!problem}
        />
        {problem ? (
          <p className="text-[12px] text-red-600">{problem} (not applied until fixed)</p>
        ) : (
          <p className="text-[12px] text-muted-foreground">
            Plain declarations style the block itself. Use <code className="rounded bg-muted px-1">&amp; strong {"{ … }"}</code> for parts inside it, and{" "}
            <code className="rounded bg-muted px-1">@media</code> for screen sizes. It can&apos;t reach the rest of the page, and images or external files aren&apos;t allowed.
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {CSS_SNIPPETS.map((s) => (
          <Button key={s.label} size="sm" variant="outline" onClick={() => edit(css.trim() ? `${css.trim()}\n\n${s.css}` : s.css)}>
            + {s.label}
          </Button>
        ))}
      </div>
      <div className="space-y-1.5">
        <Label className="text-[12px] text-muted-foreground">Preview</Label>
        <Preview style={style} text={text} css={css} id={id} />
      </div>
    </fieldset>
  );
}

/* ---- templates ------------------------------------------------------------- */

function TemplatesTab({ style, disabled, onApply }: { style: BlockStyle; disabled: boolean; onApply: (t: DesignTemplate) => void }) {
  const [items, setItems] = useState<DesignTemplate[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    listTemplates().then((res) => {
      if (!live) return;
      if (res.ok) setItems(res.data ?? []);
      else setError(res.error);
    });
    return () => {
      live = false;
    };
  }, []);

  const hasDesign = !!(style.tag || style.anim || style.css);

  async function save() {
    setBusy(true);
    const res = await createTemplate(name, { tag: style.tag, anim: style.anim, css: style.css });
    setBusy(false);
    if (!res.ok) return toast.error("Couldn't save the template", { description: res.error });
    setItems((prev) => [res.data!, ...(prev ?? [])]);
    setName("");
    toast.success(`Template "${res.data!.name}" saved`);
  }

  async function remove(t: DesignTemplate) {
    if (!confirm(`Delete the template "${t.name}"? Fields already using it keep their design.`)) return;
    const res = await deleteTemplate(t.id);
    if (!res.ok) return toast.error("Couldn't delete", { description: res.error });
    setItems((prev) => (prev ?? []).filter((x) => x.id !== t.id));
  }

  return (
    <div className="space-y-5">
      <div className="space-y-2 rounded-xl border border-border p-4">
        <div className="text-[13px] font-medium">Save this field&apos;s design</div>
        <p className="text-[12px] text-muted-foreground">Saves the tag, animation and CSS (not the text) so you can reuse them on any field.</p>
        <div className="flex gap-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Hero title, fern sweep" maxLength={80} disabled={!hasDesign} aria-label="Template name" />
          <Button onClick={save} disabled={!hasDesign || !name.trim() || busy}>
            {busy ? <Loader2 className="animate-spin" /> : <Bookmark />} Save
          </Button>
        </div>
        {!hasDesign && <p className="text-[12px] text-amber-700">Pick a tag, an animation or CSS first.</p>}
      </div>

      <div className="space-y-2">
        <div className="text-[13px] font-medium">Saved templates</div>
        {error ? (
          <p className="text-[13px] text-red-600">{error}</p>
        ) : !items ? (
          <div className="flex justify-center py-6 text-muted-foreground">
            <Loader2 className="animate-spin" />
          </div>
        ) : items.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-[13px] text-muted-foreground">No templates yet.</p>
        ) : (
          <ul className="divide-y divide-border rounded-xl border border-border">
            {items.map((t) => (
              <li key={t.id} className="flex items-center gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-medium">{t.name}</div>
                  <div className="truncate text-[11px] text-muted-foreground">
                    {[t.style.tag && `<${t.style.tag}>`, t.style.anim && ANIM_PRESETS.find((p) => p.id === t.style.anim!.preset)?.label, t.style.css && "custom CSS"].filter(Boolean).join(" · ")}
                    {" · "}
                    {relativeTime(t.createdAt)}
                  </div>
                </div>
                <Button size="sm" variant="outline" disabled={disabled} onClick={() => onApply(t)}>
                  Apply
                </Button>
                <Button size="icon-sm" variant="ghost" aria-label={`Delete ${t.name}`} className="text-zinc-500 hover:bg-red-50 hover:text-red-600" onClick={() => remove(t)}>
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
