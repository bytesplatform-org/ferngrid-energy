"use client";
import { createContext, use, useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CalendarClock, ExternalLink, Loader2, Lock, Save, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { LIMITS, PLAN_INFO, isTextPage, pathLocked, tabLocked, type Plan } from "@/lib/admin/plans";
import { SECTIONS } from "@/lib/admin/sections";
import { contentPage, type ContentPageId, type MediaKey, type SiteContent } from "@/lib/admin/site-content";
import { savePageContent } from "@/lib/admin/content-actions";
import { getIn, relativeTime, setIn, type Path } from "@/lib/admin/utils";
import { isEmptyStyle, pathKey, type BlockStyle } from "@/lib/site/style";
import { Badge } from "@/components/admin/ui/badge";
import { Button } from "@/components/admin/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/admin/ui/tabs";
import { PageHeader } from "@/components/admin/shared/page-header";
import { LockedPanel, UpgradeButton, usePlan } from "@/components/admin/shell/plan";
import { useSiteState } from "@/components/admin/shell/session-context";
import { BlockPanel } from "./block-panel";

type Styles = Record<string, BlockStyle>;

/** The field the format panel is open on. */
export type OpenBlock = { path: Path; label: string; multiline: boolean };

type EditorValue = {
  page: ContentPageId;
  draft: SiteContent;
  saved: SiteContent;
  dirty: boolean;
  get: (path: Path) => unknown;
  isEdited: (path: Path) => boolean;
  update: (path: Path, value: unknown) => void;
  save: () => void;
  discard: () => void;
  plan: Plan;
  /** Today's page limit is used up and this page isn't one of them: its text is read-only. */
  textLocked: boolean;
  /** Field or media the plan can't change. */
  isLocked: (path: Path) => boolean;
  /** Image changes still available this week, counting unsaved replacements (Infinity when unlimited). */
  imagesLeft: number;
  /** A field's design override (rich text, tag, animation, CSS) in the draft. */
  getStyle: (path: Path) => BlockStyle | undefined;
  setStyle: (path: Path, style: BlockStyle | null) => void;
  styleEdited: (path: Path) => boolean;
  /** Opens the format panel (rich text, tag, animation, CSS, templates) on a field. */
  openBlock: (block: OpenBlock) => void;
  /** Moves the design overrides of a list's items along with them (order[new] = old index, -1 = new item). */
  reorderStyles: (listPath: Path, order: number[]) => void;
  saving: boolean;
};

const EditorContext = createContext<EditorValue | null>(null);

export function useEditor() {
  const ctx = use(EditorContext);
  if (!ctx) throw new Error("useEditor must be used inside <EditorPage>");
  return ctx;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Which sections (and media) differ between two versions, for the activity log. */
function changedLabels(page: ContentPageId, from: SiteContent, to: SiteContent, mediaKeys: readonly MediaKey[]) {
  const labels = SECTIONS[page].filter((s) => s.paths.some((p) => !same(getIn(from, p), getIn(to, p)))).map((s) => s.label);
  if (mediaKeys.some((k) => !same(from.media[k], to.media[k]))) labels.push("images");
  return labels;
}

/** Style keys whose override differs between two versions (value: the new style or null). */
function styleChanges(from: Styles, to: Styles): Record<string, BlockStyle | null> {
  const out: Record<string, BlockStyle | null> = {};
  for (const k of new Set([...Object.keys(from), ...Object.keys(to)])) {
    if (!same(from[k] ?? null, to[k] ?? null)) out[k] = to[k] ?? null;
  }
  return out;
}

/** Images given a new replacement in the draft. */
function imageChanges(from: SiteContent, to: SiteContent) {
  return (Object.keys(to.media) as MediaKey[]).filter((k) => to.media[k].replacement && to.media[k].replacement !== from.media[k].replacement).length;
}

/**
 * One editor screen: holds a draft of the site content, the tabbed sections,
 * and the save / discard / view-page actions. On capped plans it also enforces the
 * daily page and weekly image limits.
 */
export function EditorPage({
  page,
  media = [],
  children,
}: {
  page: ContentPageId;
  /** Media keys this page edits (so their changes count in the summary). */
  media?: readonly MediaKey[];
  children: React.ReactNode;
}) {
  const site = useSiteState();
  const router = useRouter();
  const saved = site.content;
  const savedStyles = site.styles;
  const [draft, setDraft] = useState(saved);
  const [styles, setStyles] = useState<Styles>(savedStyles);
  const [base, setBase] = useState({ content: saved, styles: savedStyles });
  const [openBlock, setOpenBlock] = useState<OpenBlock | null>(null);
  const [saving, setSaving] = useState(false);
  /** Set after a save: the next server snapshot replaces the draft (it may be normalised, e.g. sanitized HTML). */
  const [adopt, setAdopt] = useState(false);
  const dirty = useMemo(() => !same(draft, saved) || Object.keys(styleChanges(savedStyles, styles)).length > 0, [draft, saved, styles, savedStyles]);

  // Saved copy changed underneath us (our own save, another admin): follow it unless mid-edit.
  if (base.content !== saved || base.styles !== savedStyles) {
    const untouched = same(draft, base.content) && same(styles, base.styles);
    setBase({ content: saved, styles: savedStyles });
    if (adopt || !dirty || untouched) {
      setAdopt(false);
      setDraft(saved);
      setStyles(savedStyles);
    }
  }

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const plan = usePlan();
  const capped = plan === "gold";
  const today = site.usage.pagesToday;
  const textLocked = capped && isTextPage(page) && !today.includes(page) && today.length >= LIMITS.gold.pagesPerDay;
  const pendingImages = imageChanges(saved, draft);
  const imagesLeft = capped ? LIMITS.gold.imagesPerWeek - site.usage.imagesThisWeek - pendingImages : Infinity;

  const meta = contentPage(page);
  const save = useCallback(async () => {
    if (saving) return;
    if (imagesLeft < 0) {
      toast.error("Weekly image limit reached", { description: "Keep the current image on some cards, or upgrade to Platinum." });
      return;
    }
    const changes = styleChanges(savedStyles, styles);
    const labels = changedLabels(page, saved, draft, media);
    if (Object.keys(changes).length && !labels.length) labels.push("design");
    const summary = labels.length ? `Updated ${labels.join(", ")} on ${meta.label}` : `Saved ${meta.label}`;
    setSaving(true);
    try {
      const res = await savePageContent({ page, content: draft, styles: changes, summary });
      if (!res.ok) {
        toast.error("Couldn't save", { description: res.error });
        return;
      }
      setAdopt(true);
      toast.success(`${meta.label} saved`, { description: "The website shows the change on the next visit." });
      router.refresh();
    } catch {
      toast.error("Couldn't save", { description: "Check your connection and try again." });
    } finally {
      setSaving(false);
    }
  }, [saving, imagesLeft, savedStyles, styles, page, saved, draft, media, meta.label, router]);

  const discard = useCallback(() => {
    setDraft(saved);
    setStyles(savedStyles);
  }, [saved, savedStyles]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (dirty) void save();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dirty, save]);

  const value = useMemo<EditorValue>(
    () => ({
      page,
      draft,
      saved,
      dirty,
      get: (path) => getIn(draft, path),
      isEdited: (path) => !same(getIn(draft, path), getIn(saved, path)) || !same(styles[pathKey(path)] ?? null, savedStyles[pathKey(path)] ?? null),
      update: (path, v) => setDraft((d) => setIn(d, path, v)),
      save: () => void save(),
      discard,
      plan,
      textLocked,
      isLocked: (path) => pathLocked(plan, path),
      imagesLeft,
      getStyle: (path) => styles[pathKey(path)],
      setStyle: (path, style) =>
        setStyles((prev) => {
          const key = pathKey(path);
          const next = { ...prev };
          if (!style || isEmptyStyle(style)) delete next[key];
          else next[key] = style;
          return next;
        }),
      styleEdited: (path) => !same(styles[pathKey(path)] ?? null, savedStyles[pathKey(path)] ?? null),
      openBlock: setOpenBlock,
      reorderStyles: (listPath, order) =>
        setStyles((prev) => {
          const prefix = `${pathKey(listPath)}.`;
          const next: Styles = {};
          for (const [k, v] of Object.entries(prev)) if (!k.startsWith(prefix)) next[k] = v;
          order.forEach((from, to) => {
            if (from < 0) return;
            const old = `${prefix}${from}`;
            for (const [k, v] of Object.entries(prev)) {
              if (k === old || k.startsWith(`${old}.`)) next[`${prefix}${to}${k.slice(old.length)}`] = v;
            }
          });
          return next;
        }),
      saving,
    }),
    [page, draft, saved, dirty, save, discard, plan, textLocked, imagesLeft, styles, savedStyles, saving],
  );

  const savedAt = site.savedAt[page];
  return (
    <EditorContext value={value}>
      <div className="flex flex-col gap-5">
        <PageHeader
          title={meta.label}
          description={
            <>
              Edit what visitors see on <span className="font-medium text-foreground">{meta.live === "/" ? "the home page" : meta.live}</span>
              {page === "settings" && " and across the whole site"}
              {" · "}
              {savedAt ? `Last saved ${relativeTime(savedAt)}` : "No changes saved yet"}
            </>
          }
          meta={dirty ? <Badge variant="warning" dot>Unsaved changes</Badge> : undefined}
          actions={
            <>
              <Button variant="outline" asChild>
                <a href={meta.live} target="_blank" rel="noreferrer">
                  <ExternalLink /> View page
                </a>
              </Button>
              {dirty && (
                <Button variant="outline" onClick={() => value.discard()}>
                  <Undo2 /> Discard
                </Button>
              )}
              <Button onClick={() => void save()} disabled={!dirty || saving} title="Save (⌘S)">
                {saving ? <Loader2 className="animate-spin" /> : <Save />} Save changes
              </Button>
            </>
          }
          className="mb-0"
        />
        {capped && <PlanNotice page={page} today={today} textLocked={textLocked} imagesLeft={imagesLeft} plan={plan} />}
        {children}
        {dirty && (
          <div className="sticky bottom-4 z-20 flex justify-center">
            <div className="flex items-center gap-3 rounded-2xl bg-dark py-2 pl-4 pr-2 text-sm text-white shadow-2xl">
              <span className="size-2 rounded-full bg-brand" />
              You have unsaved changes
              <Button size="sm" variant="ghost" className="text-zinc-300 hover:bg-white/10 hover:text-white" onClick={() => value.discard()}>
                Discard
              </Button>
              <Button size="sm" onClick={() => void save()} disabled={saving} className="bg-brand text-brand-foreground hover:bg-[#9bbb80]">
                Save changes
              </Button>
            </div>
          </div>
        )}
      </div>
      <BlockPanel block={openBlock} onClose={() => setOpenBlock(null)} />
    </EditorContext>
  );
}

function PlanNotice({ page, today, textLocked, imagesLeft, plan }: { page: ContentPageId; today: ContentPageId[]; textLocked: boolean; imagesLeft: number; plan: Plan }) {
  const max = LIMITS.gold.pagesPerDay;
  const usedPages = today.map((id) => contentPage(id).label).join(" and ");
  if (textLocked) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-[13px] text-amber-900">
        <Lock className="size-4 shrink-0" />
        <p className="min-w-0 flex-1">
          <span className="font-semibold">Today&apos;s limit is used up.</span> {PLAN_INFO[plan].label} includes text edits on {max} pages a day, and
          today you&apos;ve edited {usedPages}. This page is read-only until tomorrow. Images can still be changed within the weekly limit.
        </p>
        <UpgradeButton size="sm" />
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 rounded-xl border border-border bg-zinc-50 px-4 py-2.5 text-[13px] text-muted-foreground">
      <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
        <CalendarClock className="size-4" /> {PLAN_INFO[plan].label} plan
      </span>
      {isTextPage(page) && (
        <span>
          Pages edited today: <span className="font-medium text-foreground tabular">{today.length}/{max}</span>
          {today.length > 0 && ` (${today.map((id) => contentPage(id).label).join(", ")})`}
        </span>
      )}
      <span>
        Image changes left this week: <span className="font-medium text-foreground tabular">{Math.max(0, imagesLeft)}</span>
      </span>
      <span>Banners and hero videos are locked.</span>
    </div>
  );
}

/** Tabs for the page's sections (from lib/admin/sections.ts), kept in the URL as ?tab=. */
export function SectionTabs({ children }: { children: React.ReactNode }) {
  const { page, plan } = useEditor();
  const sections = SECTIONS[page];
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const requested = params.get("tab");
  const tab = sections.some((s) => s.id === requested) ? requested! : sections[0].id;
  if (sections.length < 2) return <>{children}</>;
  return (
    <Tabs value={tab} onValueChange={(v) => router.replace(`${pathname}?tab=${v}`, { scroll: false })}>
      <TabsList>
        {sections.map((s) => (
          <TabsTrigger key={s.id} value={s.id}>
            {tabLocked(plan, page, s.id) && <Lock className="opacity-60" />}
            {s.label}
          </TabsTrigger>
        ))}
      </TabsList>
      {children}
    </Tabs>
  );
}

/** One tab's content. Falls back to a plain block when the page has a single section. */
export function SectionPanel({ id, children }: { id: string; children: React.ReactNode }) {
  const { page, plan, textLocked } = useEditor();
  const section = SECTIONS[page].find((s) => s.id === id);
  const body = tabLocked(plan, page, id) ? (
    <LockedPanel title={section?.label ?? "This section"}>{section?.where}.</LockedPanel>
  ) : (
    // Text is read-only once the day's page limit is used up (images have their own weekly limit).
    <fieldset disabled={textLocked && id !== "media"} className="m-0 min-w-0 space-y-5 border-0 p-0">
      {children}
    </fieldset>
  );
  if (SECTIONS[page].length < 2) return <div className="space-y-5">{body}</div>;
  return (
    <TabsContent value={id} className="space-y-5">
      {body}
    </TabsContent>
  );
}
