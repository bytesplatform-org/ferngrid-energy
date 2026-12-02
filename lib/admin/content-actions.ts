"use server";

import { updateTag } from "next/cache";
import { serverClient } from "@/lib/supabase/server";
import { SITE_CONTENT_TAG } from "@/lib/site/content";
import { mergeShape } from "@/lib/site/merge";
import { cleanBlockStyle } from "@/lib/site/sanitize";
import { htmlToText, type BlockStyle } from "@/lib/site/style";
import { getIn } from "@/lib/site/path";
import { adminAction, type ActionResult } from "./auth";
import { loadSiteState } from "./content-data";
import { LIMITS, isTextPage, pathLocked, type Plan } from "./plans";
import { CONTENT_PAGES, defaultContent, type ContentPageId, type MediaKey, type SiteContent } from "./site-content";
import { setIn, type Path } from "./utils";

const MAX_STRING = 10_000;
const STYLE_KEY_RE = /^[a-zA-Z]+(\.[a-zA-Z0-9]+)+$/;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Caps every string in a value (defence against oversized payloads). */
function capStrings<T>(v: T): T {
  if (typeof v === "string") return v.slice(0, MAX_STRING) as T;
  if (Array.isArray(v)) return v.map(capStrings) as T;
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, capStrings(x)])) as T;
  return v;
}

/** Every leaf path in a value, for comparing locked fields. */
function changedLockedPath(plan: Plan, before: SiteContent, after: SiteContent): string | null {
  const walk = (a: unknown, b: unknown, path: Path): string | null => {
    if (same(a, b)) return null;
    if (pathLocked(plan, path)) return path.join(".");
    if (a && b && typeof a === "object" && typeof b === "object") {
      const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
      for (const k of keys) {
        const hit = walk((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], [...path, Array.isArray(a) ? Number(k) : k]);
        if (hit) return hit;
      }
      return null;
    }
    return pathLocked(plan, path) ? path.join(".") : null;
  };
  return walk(before, after, []);
}

export type SaveContentInput = {
  page: ContentPageId;
  /** The editor's whole draft. Only top-level keys that differ from what's saved are written. */
  content: SiteContent;
  /** Changed block styles (null = remove). */
  styles: Record<string, BlockStyle | null>;
  summary: string;
};

/**
 * Saves a page-copy editor. Re-checks everything on the server: the shape of
 * the content, the plan's locked fields and daily/weekly limits, the block
 * styles (rich text sanitized, CSS checked and Platinum-only). The website
 * updates on the next visit (updateTag).
 */
export async function savePageContent(input: SaveContentInput): Promise<ActionResult> {
  return adminAction(null, async (admin) => {
    const page = CONTENT_PAGES.find((p) => p.id === input?.page)?.id;
    if (!page) return { ok: false, error: "Unknown page." };

    const state = await loadSiteState(admin);
    const defaults = defaultContent();
    let next = capStrings(mergeShape(defaults, input?.content));

    // Block styles: validate, keep rich text and the plain field in step.
    const styleChanges: Record<string, BlockStyle | null> = {};
    for (const [key, raw] of Object.entries(input?.styles ?? {}).slice(0, 500)) {
      if (!STYLE_KEY_RE.test(key) || key.length > 200) return { ok: false, error: `Unknown field "${key}".` };
      const path = key.split(".").map((s) => (/^\d+$/.test(s) ? Number(s) : s));
      if (typeof getIn(next, path) !== "string") return { ok: false, error: `"${key}" isn't a text field.` };
      const existing = state.styles[key];
      const css = raw && typeof raw === "object" ? (raw as BlockStyle).css?.trim() : undefined;
      let style: BlockStyle | null;
      try {
        style = cleanBlockStyle(raw, { allowCss: admin.plan === "platinum" || (!!css && css === existing?.css) });
      } catch (e) {
        return { ok: false, error: `${key}: ${e instanceof Error ? e.message : "invalid style"}` };
      }
      if (style?.html) next = setIn(next, path, htmlToText(style.html));
      if (!same(style ?? null, existing ?? null)) styleChanges[key] = style;
    }

    const keys = (Object.keys(defaults) as (keyof SiteContent)[]).filter((k) => !same(next[k], state.content[k]));
    if (!keys.length && !Object.keys(styleChanges).length) return { ok: true };

    // Plan rules (Gold): locked fields, CSS, pages per day, images per week.
    const mediaChanged = (Object.keys(defaults.media) as MediaKey[]).filter((k) => next.media[k].replacement !== state.content.media[k].replacement && next.media[k].replacement);
    const textChanged = keys.some((k) => k !== "media") || Object.keys(styleChanges).length > 0;
    if (admin.plan === "gold") {
      const locked = changedLockedPath("gold", state.content, next);
      if (locked) return { ok: false, error: `"${locked}" isn't included in the Gold plan.` };
      if (textChanged && isTextPage(page) && !state.usage.pagesToday.includes(page) && state.usage.pagesToday.length >= LIMITS.gold.pagesPerDay) {
        return { ok: false, error: `Gold includes text edits on ${LIMITS.gold.pagesPerDay} pages a day, and today's are used.` };
      }
      if (state.usage.imagesThisWeek + mediaChanged.length > LIMITS.gold.imagesPerWeek) {
        return { ok: false, error: `Gold includes ${LIMITS.gold.imagesPerWeek} image changes a week.` };
      }
    }

    // Replacement images must come from the media library (https).
    for (const k of mediaChanged) {
      if (!/^https:\/\//.test(next.media[k].replacement ?? "")) return { ok: false, error: "Replacement images must be picked from the media library." };
    }

    const db = await serverClient();
    if (keys.length) {
      const { error } = await db.from("site_content").upsert(keys.map((k) => ({ key: k, data: next[k], updated_by: admin.userId })));
      if (error) throw new Error(`Couldn't save: ${error.message}`);
    }
    const upserts = Object.entries(styleChanges).filter(([, s]) => s) as [string, BlockStyle][];
    const removals = Object.entries(styleChanges).filter(([, s]) => !s).map(([k]) => k);
    if (upserts.length) {
      const { error } = await db.from("content_styles").upsert(upserts.map(([path, style]) => ({ path, style })));
      if (error) throw new Error(`Couldn't save the styles: ${error.message}`);
    }
    if (removals.length) {
      const { error } = await db.from("content_styles").delete().in("path", removals);
      if (error) throw new Error(`Couldn't remove styles: ${error.message}`);
    }
    const { error: logError } = await db.from("content_changes").insert({
      user_id: admin.userId,
      page_id: page,
      text_changed: textChanged && isTextPage(page),
      images: mediaChanged.length,
      summary: String(input?.summary ?? "").slice(0, 300) || "Saved",
    });
    if (logError) console.error("[content history]", logError.message);

    updateTag(SITE_CONTENT_TAG);
    return { ok: true };
  });
}

/** Puts one page's fields (by top-level key) back to the built-in copy in lib/content.ts. */
export async function resetContentKeys(keys: (keyof SiteContent)[]): Promise<ActionResult> {
  return adminAction(null, async (admin) => {
    if (admin.plan !== "platinum") return { ok: false, error: "Restoring the original copy is part of the Platinum plan." };
    const valid = Object.keys(defaultContent());
    const list = (Array.isArray(keys) ? keys : []).filter((k) => valid.includes(k));
    if (!list.length) return { ok: false, error: "Nothing to restore." };
    const db = await serverClient();
    const { error } = await db.from("site_content").delete().in("key", list);
    if (error) throw new Error(error.message);
    const { error: sErr } = await db.from("content_styles").delete().or(list.map((k) => `path.like.${k}.*`).join(","));
    if (sErr) throw new Error(sErr.message);
    updateTag(SITE_CONTENT_TAG);
    return { ok: true };
  });
}
