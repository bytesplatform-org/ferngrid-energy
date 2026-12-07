import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { defaultContent, type SiteContent } from "@/lib/admin/site-content";
import { publicClient } from "@/lib/supabase/public";
import { withHardcodedHome } from "./hardcoded-copy";
import { mergeShape } from "./merge";
import { cleanBlockStyle } from "./sanitize";
import type { BlockStyle } from "./style";

/** Cache tag for the page copy and block styles; the admin's save calls updateTag on it. */
export const SITE_CONTENT_TAG = "site-content";

export type ContentStyles = Record<string, BlockStyle>;

/** The website's copy: lib/content.ts with the admin's saved changes on top. */
export async function getSiteContent(): Promise<SiteContent> {
  "use cache";
  cacheLife("max");
  cacheTag(SITE_CONTENT_TAG);
  const defaults = defaultContent();
  const db = publicClient();
  if (!db) return defaults;
  const { data, error } = await db.from("site_content").select("key, data");
  if (error) throw new Error(`Couldn't load the site content: ${error.message}`);
  const saved = Object.fromEntries((data ?? []).map((r) => [r.key, r.data]));
  // TEMPORARY: Home's Our Software / Our Services copy is pinned in code; see lib/site/hardcoded-copy.ts.
  return withHardcodedHome(mergeShape(defaults, saved));
}

/** Design overrides per field path (sanitized again on read). */
export async function getContentStyles(): Promise<ContentStyles> {
  "use cache";
  cacheLife("max");
  cacheTag(SITE_CONTENT_TAG);
  const db = publicClient();
  if (!db) return {};
  const { data, error } = await db.from("content_styles").select("path, style");
  if (error) throw new Error(`Couldn't load the content styles: ${error.message}`);
  const out: ContentStyles = {};
  for (const row of data ?? []) {
    try {
      const style = cleanBlockStyle(row.style, { allowCss: true });
      if (style) out[row.path] = style;
    } catch {
      // unsafe CSS that slipped in some other way: drop the style
    }
  }
  return out;
}
