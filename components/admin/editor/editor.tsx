"use client";
import { createContext, use, useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ExternalLink, Info, Save, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { SECTIONS } from "@/lib/admin/sections";
import { contentPage, type ContentPageId, type MediaKey, type SiteContent } from "@/lib/admin/site-content";
import { saveContent, useAdmin } from "@/lib/admin/store";
import { getIn, relativeTime, setIn, type Path } from "@/lib/admin/utils";
import { Badge } from "@/components/admin/ui/badge";
import { Button } from "@/components/admin/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/admin/ui/tabs";
import { PageHeader } from "@/components/admin/shared/page-header";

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

/**
 * One editor screen: holds a draft of the site content, the tabbed sections,
 * and the save / discard / view-page actions.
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
  const store = useAdmin();
  const saved = store.content;
  const [draft, setDraft] = useState(saved);
  const [base, setBase] = useState(saved);
  const dirty = useMemo(() => !same(draft, saved), [draft, saved]);

  // Saved copy changed underneath us (demo reset, another tab): follow it unless mid-edit.
  if (base !== saved) {
    setBase(saved);
    if (!dirty || same(draft, base)) setDraft(saved);
  }

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const meta = contentPage(page);
  const save = useCallback(() => {
    const labels = changedLabels(page, saved, draft, media);
    const summary = labels.length ? `Updated ${labels.join(", ")} on ${meta.label}` : `Saved ${meta.label}`;
    saveContent(page, draft, summary);
    toast.success(`${meta.label} saved`, {
      description: "Demo mode: saved in this browser only. The live website hasn't changed.",
    });
  }, [draft, saved, page, media, meta.label]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (dirty) save();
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
      isEdited: (path) => !same(getIn(draft, path), getIn(saved, path)),
      update: (path, v) => setDraft((d) => setIn(d, path, v)),
      save,
      discard: () => setDraft(saved),
    }),
    [page, draft, saved, dirty, save],
  );

  const savedAt = store.savedAt[page];
  return (
    <EditorContext value={value}>
      <div className="space-y-5">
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
              <Button onClick={save} disabled={!dirty} title="Save (⌘S)">
                <Save /> Save changes
              </Button>
            </>
          }
          className="mb-0"
        />
        <DemoNotice />
        {children}
        {dirty && (
          <div className="sticky bottom-4 z-20 flex justify-center">
            <div className="flex items-center gap-3 rounded-2xl bg-dark py-2 pl-4 pr-2 text-sm text-white shadow-2xl">
              <span className="size-2 rounded-full bg-brand" />
              You have unsaved changes
              <Button size="sm" variant="ghost" className="text-zinc-300 hover:bg-white/10 hover:text-white" onClick={() => value.discard()}>
                Discard
              </Button>
              <Button size="sm" onClick={save} className="bg-brand text-brand-foreground hover:bg-[#9bbb80]">
                Save changes
              </Button>
            </div>
          </div>
        )}
      </div>
    </EditorContext>
  );
}

export function DemoNotice() {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-brand/40 bg-primary-soft px-3.5 py-2.5 text-[13px] text-[#3a4a2c]">
      <Info className="mt-px size-4 shrink-0" />
      <p>
        <span className="font-medium">Demo mode.</span> Saving keeps your changes in this browser so you can review them here. The live website
        won&apos;t change until the database is connected.
      </p>
    </div>
  );
}

/** Tabs for the page's sections (from lib/admin/sections.ts), kept in the URL as ?tab=. */
export function SectionTabs({ children }: { children: React.ReactNode }) {
  const { page } = useEditor();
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
  const { page } = useEditor();
  if (SECTIONS[page].length < 2) return <div className="space-y-5">{children}</div>;
  return (
    <TabsContent value={id} className="space-y-5">
      {children}
    </TabsContent>
  );
}
