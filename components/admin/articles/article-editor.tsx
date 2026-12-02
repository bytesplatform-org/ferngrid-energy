"use client";
import { useCallback, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { AlertTriangle, ArrowDown, ArrowUp, CheckCircle2, Columns2, ExternalLink, EyeOff, ImagePlus, Loader2, Plus, Save, Send, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { SITE } from "@/lib/content";
import {
  LIMITS,
  articleErrors,
  articleWarnings,
  metaDescriptionHint,
  metaTitleHint,
  readingMinutes,
  slugify,
  type ArticleInput,
} from "@/lib/articles/rules";
import { parseImageUrl, withSize } from "@/lib/articles/images";
import type { Article } from "@/lib/articles/types";
import { deleteArticle, saveArticle } from "@/lib/admin/article-actions";
import { cn, relativeTime } from "@/lib/admin/utils";
import { Markdown } from "@/app/_components/article/markdown";
import { Badge } from "@/components/admin/ui/badge";
import { Button } from "@/components/admin/ui/button";
import { Card } from "@/components/admin/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/admin/ui/dialog";
import { Input } from "@/components/admin/ui/input";
import { Textarea } from "@/components/admin/ui/textarea";
import { PageHeader, SectionTitle } from "@/components/admin/shared/page-header";
import { Field, useLeaveWarning, useSaveShortcut } from "@/components/admin/content/form";
import { MediaPicker } from "@/components/admin/media/media-picker";
import { imageMarkdown } from "@/components/admin/media/media-library";

const DEFAULT_AUTHOR = "FernGrid Energy";

function toInput(a: Article | null): ArticleInput {
  return {
    id: a?.id ?? null,
    title: a?.title ?? "",
    slug: a?.slug ?? "",
    targetKeyword: a?.targetKeyword ?? "",
    metaTitle: a?.metaTitle ?? "",
    metaDescription: a?.metaDescription ?? "",
    excerpt: a?.excerpt ?? "",
    bodyMd: a?.bodyMd ?? "",
    coverImageUrl: a?.coverImageUrl ?? "",
    coverImageAlt: a?.coverImageAlt ?? "",
    authorName: a?.authorName ?? DEFAULT_AUTHOR,
    faq: a?.faq ?? [],
    status: a?.status ?? "draft",
    publishedAt: a?.publishedAt ? a.publishedAt.slice(0, 10) : "",
  };
}

const same = (a: ArticleInput, b: ArticleInput) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Article editor: Markdown with a live preview (the same renderer as the
 * website), SEO fields with length hints, cover image, FAQ pairs and
 * publishing. Blocking problems (no title, bad slug, an H1 in the body, cover
 * without alt …) stop the save, here and again on the server.
 */
export function ArticleEditor({ article }: { article: Article | null }) {
  const router = useRouter();
  const [saved, setSaved] = useState(() => toInput(article));
  const [draft, setDraft] = useState(saved);
  const [slugTouched, setSlugTouched] = useState(!!article);
  const [preview, setPreview] = useState(true);
  const [picker, setPicker] = useState<"cover" | "body" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, start] = useTransition();
  const body = useRef<HTMLTextAreaElement>(null);

  const dirty = !same(draft, saved);
  useLeaveWarning(dirty);

  const set = <K extends keyof ArticleInput>(key: K, value: ArticleInput[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const errors = useMemo(() => articleErrors(draft), [draft]);
  const publishErrors = useMemo(() => articleErrors({ ...draft, status: "published" }), [draft]);
  const warnings = useMemo(() => articleWarnings(draft), [draft]);
  const isPublished = saved.status === "published";
  const slugChanged = isPublished && !!article && draft.slug !== saved.slug;

  const save = useCallback(
    (status: "draft" | "published") => {
      const input = { ...draft, status };
      const problems = Object.values(articleErrors(input));
      if (problems.length) {
        toast.error("Fix these first", { description: problems.join(" ") });
        return;
      }
      start(async () => {
        const res = await saveArticle(input);
        if (!res.ok || !res.data) {
          toast.error("Not saved", { description: res.ok ? undefined : res.error });
          return;
        }
        const next = { ...input, id: res.data.id, publishedAt: input.publishedAt || (status === "published" ? new Date().toISOString().slice(0, 10) : "") };
        setSaved(next);
        setDraft(next);
        toast.success(status === "published" ? (isPublished ? "Published changes are live" : "Article published") : isPublished ? "Unpublished: saved as a draft" : "Draft saved");
        if (!article) router.replace(`/admin/articles/${res.data.id}`);
        else router.refresh();
      });
    },
    [draft, article, isPublished, router],
  );

  useSaveShortcut(dirty && !pending, () => save(draft.status));

  const insertAtCursor = (text: string) => {
    const el = body.current;
    const md = draft.bodyMd;
    const at = el ? el.selectionStart : md.length;
    const before = md.slice(0, at);
    const pad = before && !before.endsWith("\n\n") ? (before.endsWith("\n") ? "\n" : "\n\n") : "";
    const next = `${before}${pad}${text}\n\n${md.slice(at)}`;
    set("bodyMd", next);
    requestAnimationFrame(() => {
      if (!el) return;
      const pos = before.length + pad.length + text.length + 2;
      el.focus();
      el.setSelectionRange(pos, pos);
    });
  };

  const titleHint = metaTitleHint(draft.metaTitle);
  const descHint = metaDescriptionHint(draft.metaDescription);
  const cover = draft.coverImageUrl ? parseImageUrl(draft.coverImageUrl) : null;
  const snippetTitle = draft.metaTitle.trim() || draft.title || "Article title";
  const snippetDesc = draft.metaDescription.trim() || draft.excerpt.trim() || "Add a meta description: Google shows it under the title.";

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={article ? draft.title || "Untitled article" : "New article"}
        description={
          article ? (
            <>
              {SITE.url.replace("https://", "")}/{saved.slug} · last saved {relativeTime(article.updatedAt)}
            </>
          ) : (
            "A new article for the content hub. It stays a draft until you publish it."
          )
        }
        meta={
          <>
            <Badge variant={isPublished ? "success" : "secondary"} dot>
              {isPublished ? "Published" : "Draft"}
            </Badge>
            {dirty && (
              <Badge variant="warning" dot>
                Unsaved changes
              </Badge>
            )}
            <span className="text-[12px] text-muted-foreground">{readingMinutes(draft.bodyMd)} min read</span>
          </>
        }
        actions={
          <>
            {isPublished && (
              <Button variant="outline" asChild>
                <a href={`/${saved.slug}`} target="_blank" rel="noreferrer">
                  <ExternalLink /> View live
                </a>
              </Button>
            )}
            <Button variant="outline" onClick={() => setPreview((p) => !p)} aria-pressed={preview}>
              <Columns2 /> {preview ? "Hide preview" : "Show preview"}
            </Button>
            {isPublished ? (
              <>
                <Button variant="outline" disabled={pending} onClick={() => save("draft")}>
                  <EyeOff /> Unpublish
                </Button>
                <Button disabled={pending || !dirty || Object.keys(publishErrors).length > 0} onClick={() => save("published")}>
                  {pending ? <Loader2 className="animate-spin" /> : <Save />} Update live article
                </Button>
              </>
            ) : (
              <>
                <Button variant="outline" disabled={pending || (!dirty && !!article)} onClick={() => save("draft")}>
                  {pending ? <Loader2 className="animate-spin" /> : <Save />} Save draft
                </Button>
                <Button disabled={pending || Object.keys(publishErrors).length > 0} onClick={() => save("published")} title={Object.values(publishErrors)[0]}>
                  <Send /> Publish
                </Button>
              </>
            )}
          </>
        }
        className="mb-0"
      />

      {slugChanged && (
        <Notice tone="warn">
          You changed the address of a published article. Saving adds a permanent (308) redirect from <code>/{saved.slug}</code> to <code>/{draft.slug}</code>, so
          existing links and search results keep working.
        </Notice>
      )}

      <div className={cn("grid gap-5", preview ? "2xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" : "xl:grid-cols-[minmax(0,1fr)_360px]")}>
        <div className="space-y-5">
          <Card className="space-y-5 p-5">
            <Field label="Title (the page's H1)" htmlFor="a-title" error={errors.title} hint={`${draft.title.length}/${LIMITS.title}`}>
              <Input
                id="a-title"
                value={draft.title}
                maxLength={LIMITS.title}
                onChange={(e) => {
                  const title = e.target.value;
                  setDraft((d) => ({ ...d, title, ...(!slugTouched && { slug: slugify(title) }) }));
                }}
                placeholder="e.g. BAL-007-1 explained: what changes for balancing authorities"
                className="h-10 text-[15px]"
              />
            </Field>
            <div className="grid gap-5 md:grid-cols-2">
              <Field label="Slug (URL)" htmlFor="a-slug" error={errors.slug} hint={`${SITE.url.replace("https://", "")}/${draft.slug || "…"}`}>
                <Input
                  id="a-slug"
                  value={draft.slug}
                  maxLength={100}
                  onChange={(e) => {
                    setSlugTouched(true);
                    set("slug", e.target.value.toLowerCase().replace(/\s+/g, "-"));
                  }}
                  onBlur={() => set("slug", slugify(draft.slug))}
                />
              </Field>
              <Field label="Target keyword" htmlFor="a-kw" hint="The search phrase this article should rank for.">
                <Input id="a-kw" value={draft.targetKeyword} maxLength={LIMITS.targetKeyword} onChange={(e) => set("targetKeyword", e.target.value)} placeholder="e.g. BAL-007-1" />
              </Field>
            </div>
          </Card>

          <Card className="p-5">
            <SectionTitle
              action={
                <Button size="sm" variant="outline" onClick={() => setPicker("body")}>
                  <ImagePlus /> Insert image
                </Button>
              }
            >
              Body (Markdown)
            </SectionTitle>
            <Textarea
              ref={body}
              value={draft.bodyMd}
              onChange={(e) => set("bodyMd", e.target.value)}
              rows={28}
              spellCheck
              className="font-mono text-[13px] leading-relaxed"
              placeholder={"Start with an introduction, then sections:\n\n## What BAL-007-1 requires\n\nText with **bold**, [links](/contact) and lists:\n\n- one\n- two"}
              aria-label="Article body in Markdown"
            />
            <p className={cn("mt-2 text-[12px]", errors.bodyMd ? "text-red-600" : "text-muted-foreground")}>
              {errors.bodyMd ?? "## for sections, ### for sub-sections (the title is the only H1). **bold**, *italic*, [text](/contact), - lists, | tables |."}
            </p>
          </Card>

          {!preview && seoAndPublishing()}
        </div>

        {preview ? (
          <div className="space-y-5">
            <Card className="overflow-hidden">
              <div className="flex items-center justify-between border-b border-border px-5 py-3">
                <span className="text-[13px] font-medium">Live preview</span>
                <span className="text-[12px] text-muted-foreground">As it renders on the website</span>
              </div>
              <div className="max-h-[78vh] overflow-y-auto bg-[#f8f9f7] px-6 py-8 md:px-10">
                <h1 className="mb-6 text-[32px] font-light leading-tight text-[#12160a]" style={{ fontFamily: "var(--font-dosis), sans-serif" }}>
                  {draft.title || "Article title"}
                </h1>
                {cover && (
                  <div className="relative mb-8 aspect-[16/9] overflow-hidden rounded-xl bg-zinc-200">
                    <Image src={cover.src} alt={draft.coverImageAlt} fill sizes="640px" className="object-cover" />
                  </div>
                )}
                {draft.bodyMd.trim() ? <Markdown>{draft.bodyMd}</Markdown> : <p className="text-[14px] text-muted-foreground">The body appears here as you type.</p>}
                {draft.faq.some((f) => f.q && f.a) && (
                  <div className="mt-12 border-t border-zinc-300 pt-8">
                    <h2 className="mb-4 text-2xl font-light" style={{ fontFamily: "var(--font-dosis), sans-serif" }}>
                      Frequently asked questions
                    </h2>
                    {draft.faq
                      .filter((f) => f.q && f.a)
                      .map((f, i) => (
                        <div key={i} className="border-b border-zinc-200 py-4">
                          <p className="font-medium">{f.q}</p>
                          <Markdown className="mt-2">{f.a}</Markdown>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </Card>
            {renderChecks()}
            {seoAndPublishing()}
          </div>
        ) : (
          <div className="space-y-5">{renderChecks()}</div>
        )}
      </div>

      <MediaPicker
        open={picker !== null}
        onOpenChange={(o) => !o && setPicker(null)}
        title={picker === "cover" ? "Choose a cover image" : "Insert an image"}
        onPick={(m) => {
          if (picker === "cover") {
            setDraft((d) => ({ ...d, coverImageUrl: m.width && m.height ? withSize(m.url, m.width, m.height) : m.url, coverImageAlt: d.coverImageAlt || m.alt }));
          } else {
            insertAtCursor(imageMarkdown(m));
          }
        }}
      />

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this article?</DialogTitle>
            <DialogDescription>
              {isPublished ? `/${saved.slug} will return "page not found" and drop out of the sitemap. ` : ""}This can&apos;t be undone. To take it off the site but keep it,
              unpublish instead.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDelete(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() =>
                article &&
                start(async () => {
                  const res = await deleteArticle(article.id);
                  if (!res.ok) return void toast.error("Not deleted", { description: res.error });
                  toast.success("Article deleted");
                  setSaved(draft);
                  router.replace("/admin/articles");
                })
              }
            >
              <Trash2 /> Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );

  // Sections that move between the sidebar and the preview column. Plain functions
  // (not components) so inputs keep focus across renders.
  function seoAndPublishing() {
    return (
      <>
        <Card className="space-y-5 p-5">
          <SectionTitle className="mb-0">Search & sharing</SectionTitle>
          <div className="rounded-lg border border-border bg-white p-4">
            <p className="truncate text-[12px] text-emerald-800">
              {SITE.url.replace("https://", "")} › {draft.slug || "…"}
            </p>
            <p className="truncate text-[17px] leading-snug text-[#1a0dab]">{snippetTitle}</p>
            <p className="line-clamp-2 text-[13px] text-zinc-600">{snippetDesc}</p>
          </div>
          <Field label="Meta title" htmlFor="a-mt" hint={titleHint.text} tone={titleHint.tone} error={errors.metaTitle}>
            <Input id="a-mt" value={draft.metaTitle} maxLength={LIMITS.metaTitle} onChange={(e) => set("metaTitle", e.target.value)} placeholder={draft.title} />
          </Field>
          <Field label="Meta description" htmlFor="a-md" hint={descHint.text} tone={descHint.tone} error={errors.metaDescription}>
            <Textarea id="a-md" rows={3} value={draft.metaDescription} maxLength={LIMITS.metaDescription} onChange={(e) => set("metaDescription", e.target.value)} />
          </Field>
          <Field label="Excerpt" htmlFor="a-ex" hint="Shown under the title on the article page. Used as the description if the meta description is empty." error={errors.excerpt}>
            <Textarea id="a-ex" rows={3} value={draft.excerpt} maxLength={LIMITS.excerpt} onChange={(e) => set("excerpt", e.target.value)} />
          </Field>
        </Card>

        <Card className="space-y-4 p-5">
          <SectionTitle className="mb-0">Cover image</SectionTitle>
          {cover ? (
            <div className="relative aspect-[16/9] overflow-hidden rounded-lg bg-zinc-100">
              <Image src={cover.src} alt={draft.coverImageAlt} fill sizes="360px" className="object-cover" />
              <Button size="icon-sm" variant="secondary" className="absolute right-2 top-2" onClick={() => setDraft((d) => ({ ...d, coverImageUrl: "", coverImageAlt: "" }))} aria-label="Remove cover image">
                <X />
              </Button>
            </div>
          ) : (
            <p className="text-[13px] text-muted-foreground">Optional. Shown at the top of the article and when it&apos;s shared on social media.</p>
          )}
          <Button variant="outline" size="sm" onClick={() => setPicker("cover")}>
            <ImagePlus /> {cover ? "Change image" : "Choose image"}
          </Button>
          {cover && (
            <Field label="Cover alt text" htmlFor="a-alt" error={errors.coverImageAlt}>
              <Input id="a-alt" value={draft.coverImageAlt} maxLength={LIMITS.coverAlt} onChange={(e) => set("coverImageAlt", e.target.value)} />
            </Field>
          )}
        </Card>

        <Card className="space-y-4 p-5">
          <SectionTitle
            className="mb-0"
            action={
              <Button size="sm" variant="outline" disabled={draft.faq.length >= LIMITS.faqItems} onClick={() => set("faq", [...draft.faq, { q: "", a: "" }])}>
                <Plus /> Add question
              </Button>
            }
          >
            FAQ
          </SectionTitle>
          <p className="text-[13px] text-muted-foreground">Questions at the end of the article. They&apos;re also sent to Google as FAQ data.</p>
          {errors.faqItem && <p className="text-[12px] text-red-600">{errors.faqItem}</p>}
          {draft.faq.map((f, i) => (
            <div key={i} className="space-y-2 rounded-lg border border-border p-3">
              <div className="flex items-center gap-1">
                <span className="flex-1 text-[12px] font-medium text-muted-foreground">Question {i + 1}</span>
                <Button size="icon-sm" variant="ghost" disabled={i === 0} onClick={() => set("faq", move(draft.faq, i, -1))} aria-label="Move up">
                  <ArrowUp />
                </Button>
                <Button size="icon-sm" variant="ghost" disabled={i === draft.faq.length - 1} onClick={() => set("faq", move(draft.faq, i, 1))} aria-label="Move down">
                  <ArrowDown />
                </Button>
                <Button size="icon-sm" variant="ghost" onClick={() => set("faq", draft.faq.filter((_, j) => j !== i))} aria-label="Remove question">
                  <Trash2 />
                </Button>
              </div>
              <Input value={f.q} maxLength={LIMITS.faqQuestion} onChange={(e) => set("faq", draft.faq.map((x, j) => (j === i ? { ...x, q: e.target.value } : x)))} placeholder="Question" aria-label={`Question ${i + 1}`} />
              <Textarea rows={3} value={f.a} maxLength={LIMITS.faqAnswer} onChange={(e) => set("faq", draft.faq.map((x, j) => (j === i ? { ...x, a: e.target.value } : x)))} placeholder="Answer (Markdown)" aria-label={`Answer ${i + 1}`} />
            </div>
          ))}
        </Card>

        <Card className="space-y-4 p-5">
          <SectionTitle className="mb-0">Publishing</SectionTitle>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Publish date" htmlFor="a-date" hint={draft.publishedAt ? undefined : "Today, when you publish."} error={errors.publishedAt}>
              <Input id="a-date" type="date" value={draft.publishedAt} onChange={(e) => set("publishedAt", e.target.value)} />
            </Field>
            <Field label="Author" htmlFor="a-author">
              <Input id="a-author" value={draft.authorName} maxLength={LIMITS.author} onChange={(e) => set("authorName", e.target.value)} />
            </Field>
          </div>
          {article && (
            <Button variant="ghost" size="sm" className="text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => setConfirmDelete(true)}>
              <Trash2 /> Delete article
            </Button>
          )}
        </Card>
      </>
    );
  }

  function renderChecks() {
    const blocking = Object.values(publishErrors);
    return (
      <Card className="space-y-3 p-5">
        <SectionTitle className="mb-0">Checks</SectionTitle>
        {blocking.length === 0 && warnings.length === 0 ? (
          <p className="flex items-center gap-2 text-[13px] text-emerald-700">
            <CheckCircle2 className="size-4" /> Ready to publish.
          </p>
        ) : (
          <ul className="space-y-2 text-[13px]">
            {blocking.map((m) => (
              <li key={m} className="flex gap-2 text-red-700">
                <X className="mt-0.5 size-4 shrink-0" /> {m}
              </li>
            ))}
            {warnings.map((m) => (
              <li key={m} className="flex gap-2 text-amber-800">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" /> {m}
              </li>
            ))}
          </ul>
        )}
      </Card>
    );
  }
}

function move<T>(list: T[], i: number, by: -1 | 1): T[] {
  const next = [...list];
  const [item] = next.splice(i, 1);
  next.splice(i + by, 0, item);
  return next;
}

function Notice({ tone, children }: { tone: "warn"; children: React.ReactNode }) {
  return (
    <div className={cn("flex items-start gap-3 rounded-xl border px-4 py-3 text-[13px]", tone === "warn" && "border-amber-300 bg-amber-50 text-amber-900")}>
      <AlertTriangle className="mt-px size-4 shrink-0" />
      <p className="min-w-0 flex-1">{children}</p>
    </div>
  );
}
