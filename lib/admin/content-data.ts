import "server-only";
import { serverClient } from "@/lib/supabase/server";
import { mergeShape } from "@/lib/site/merge";
import { cleanBlockStyle } from "@/lib/site/sanitize";
import type { BlockStyle } from "@/lib/site/style";
import type { Admin } from "./auth";
import { CONTENT_PAGES, defaultContent, type ContentPageId } from "./site-content";
import { usageWindows, type SiteState } from "./site-state";

const isPage = (v: string): v is ContentPageId => CONTENT_PAGES.some((p) => p.id === v);

/** Everything the page-copy editors need, read fresh (uncached) with the admin's session. */
export async function loadSiteState(admin: Admin): Promise<SiteState> {
  const db = await serverClient();
  const { day, week } = usageWindows();
  const [content, styles, history, mine] = await Promise.all([
    db.from("site_content").select("key, data"),
    db.from("content_styles").select("path, style"),
    db.from("content_changes").select("id, page_id, summary, created_at").order("created_at", { ascending: false }).limit(60),
    db.from("content_changes").select("page_id, text_changed, images, created_at").eq("user_id", admin.userId).gte("created_at", week),
  ]);
  for (const r of [content, styles, history, mine]) if (r.error) throw new Error(`Couldn't load the page copy: ${r.error.message}`);

  const saved = Object.fromEntries((content.data ?? []).map((r) => [r.key, r.data]));
  const styleMap: Record<string, BlockStyle> = {};
  for (const r of styles.data ?? []) {
    try {
      const s = cleanBlockStyle(r.style, { allowCss: true });
      if (s) styleMap[r.path] = s;
    } catch {
      /* unsafe stored CSS: ignore */
    }
  }

  const savedAt: SiteState["savedAt"] = {};
  for (const r of history.data ?? []) if (isPage(r.page_id) && !savedAt[r.page_id]) savedAt[r.page_id] = r.created_at;

  const pagesToday = [...new Set((mine.data ?? []).filter((r) => r.text_changed && r.created_at >= day && isPage(r.page_id)).map((r) => r.page_id as ContentPageId))];
  const imagesThisWeek = (mine.data ?? []).reduce((n, r) => n + (r.images ?? 0), 0);

  return {
    content: mergeShape(defaultContent(), saved),
    styles: styleMap,
    savedAt,
    activity: (history.data ?? [])
      .filter((r) => isPage(r.page_id))
      .slice(0, 30)
      .map((r) => ({ id: String(r.id), page: r.page_id as ContentPageId, title: r.summary ?? "Saved", at: r.created_at })),
    usage: { pagesToday, imagesThisWeek },
  };
}
