"use server";

import { randomBytes } from "node:crypto";
import { serverClient } from "@/lib/supabase/server";
import { MEDIA_BUCKET } from "@/lib/supabase/env";
import { slugify } from "@/lib/articles/rules";
import { MEDIA_ALT_MAX, MEDIA_MAX_BYTES, MEDIA_TYPES, isMediaType, uploadProblem, type MediaItem } from "@/lib/media/rules";
import { adminAction, type ActionResult } from "./auth";

/**
 * Media library. Files go straight from the browser to the storage bucket with a
 * one-time signed upload URL (so large images don't pass through a Server
 * Action's body limit); the server picks the file name and checks the result.
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PATH_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*-[0-9a-f]{8}\.(?:jpg|png|webp|avif)$/;

type MediaRow = { id: string; path: string; url: string; alt: string; width: number | null; height: number | null; bytes: number | null; created_at: string };

const toItem = (r: MediaRow): MediaItem => ({
  id: r.id,
  path: r.path,
  url: r.url,
  alt: r.alt,
  width: r.width,
  height: r.height,
  bytes: r.bytes,
  createdAt: r.created_at,
});

const cleanAlt = (alt: unknown) => (typeof alt === "string" ? alt.replace(/\s+/g, " ").trim().slice(0, MEDIA_ALT_MAX) : "");
const dim = (n: unknown) => (typeof n === "number" && Number.isInteger(n) && n > 0 && n <= 20_000 ? n : null);

export async function listMedia(): Promise<ActionResult<MediaItem[]>> {
  return adminAction(null, async () => {
    const db = await serverClient();
    const { data, error } = await db.from("media").select("id, path, url, alt, width, height, bytes, created_at").order("created_at", { ascending: false }).limit(1000);
    if (error) throw new Error(`Couldn't load the media library: ${error.message}`);
    return { ok: true, data: (data ?? []).map(toItem) };
  });
}

/** Step 1: check the file, choose its name ("{name}-{hash}.{ext}") and return a one-time upload URL. */
export async function prepareUpload(file: { name: string; type: string; size: number }): Promise<ActionResult<{ path: string; token: string }>> {
  return adminAction(null, async () => {
    const problem = uploadProblem({ type: String(file?.type ?? ""), size: Number(file?.size ?? 0) });
    if (problem) return { ok: false, error: problem };
    const type = String(file.type);
    if (!isMediaType(type)) return { ok: false, error: "Unsupported image type." };
    const base = slugify(String(file.name ?? "").replace(/\.[a-z0-9]+$/i, "")).slice(0, 60).replace(/-+$/, "") || "image";
    const path = `${base}-${randomBytes(4).toString("hex")}.${MEDIA_TYPES[type]}`;
    const db = await serverClient();
    const { data, error } = await db.storage.from(MEDIA_BUCKET).createSignedUploadUrl(path);
    if (error || !data) throw new Error(`Couldn't start the upload: ${error?.message ?? "no upload URL"}`);
    return { ok: true, data: { path: data.path, token: data.token } };
  });
}

/** Step 2: after the browser uploaded the file, check what arrived and add it to the library. */
export async function finishUpload(input: { path: string; alt: string; width: number; height: number }): Promise<ActionResult<MediaItem>> {
  return adminAction(null, async () => {
    const path = String(input?.path ?? "");
    if (!PATH_RE.test(path)) return { ok: false, error: "Unknown upload." };
    const alt = cleanAlt(input?.alt);
    const db = await serverClient();
    const bucket = db.storage.from(MEDIA_BUCKET);

    const { data: info, error: infoError } = await bucket.info(path);
    if (infoError || !info) return { ok: false, error: "The upload didn't arrive. Try again." };
    const size = info.size ?? info.metadata?.size;
    const type = info.contentType ?? info.metadata?.mimetype;
    if ((typeof size === "number" && size > MEDIA_MAX_BYTES) || (typeof type === "string" && !isMediaType(type))) {
      await bucket.remove([path]);
      return { ok: false, error: "That file isn't a supported image under 5 MB." };
    }
    if (!alt) {
      await bucket.remove([path]);
      return { ok: false, error: "Describe the image: alt text is required." };
    }

    const url = bucket.getPublicUrl(path).data.publicUrl;
    const { data, error } = await db
      .from("media")
      .insert({ path, url, alt, width: dim(input?.width), height: dim(input?.height), bytes: typeof size === "number" ? size : null })
      .select("id, path, url, alt, width, height, bytes, created_at")
      .single();
    if (error) {
      await bucket.remove([path]);
      throw new Error(`Couldn't save the image: ${error.message}`);
    }
    return { ok: true, data: toItem(data) };
  });
}

export async function updateMediaAlt(id: string, alt: string): Promise<ActionResult> {
  return adminAction(null, async () => {
    if (!UUID_RE.test(id)) return { ok: false, error: "Unknown image." };
    const clean = cleanAlt(alt);
    if (!clean) return { ok: false, error: "Alt text can't be empty." };
    const db = await serverClient();
    const { error } = await db.from("media").update({ alt: clean }).eq("id", id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
}

/**
 * Deletes an image, unless something on the website still shows it (an
 * article, a FAQ answer, or a page-copy image replacement): deleting it would
 * leave a broken image there.
 */
export async function deleteMedia(id: string): Promise<ActionResult> {
  return adminAction(null, async () => {
    if (!UUID_RE.test(id)) return { ok: false, error: "Unknown image." };
    const db = await serverClient();
    const { data: item, error } = await db.from("media").select("path, url").eq("id", id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!item) return { ok: false, error: "This image was already deleted." };

    const [articles, faq, pages] = await Promise.all([
      db.from("articles").select("title, cover_image_url, body_md"),
      db.from("faq_items").select("question, answer_md"),
      db.from("site_content").select("data").eq("key", "media").maybeSingle(),
    ]);
    if (articles.error) throw new Error(articles.error.message);
    if (faq.error) throw new Error(faq.error.message);
    if (pages.error) throw new Error(pages.error.message);

    const usedBy = [
      ...(articles.data ?? []).filter((a) => a.cover_image_url?.startsWith(item.url) || a.body_md.includes(item.url)).map((a) => `the article "${a.title}"`),
      ...(faq.data ?? []).filter((f) => f.answer_md.includes(item.url)).map((f) => `the FAQ answer "${f.question}"`),
      ...Object.values((pages.data?.data ?? {}) as Record<string, { label?: string; replacement?: string }>)
        .filter((m) => m?.replacement?.startsWith(item.url))
        .map((m) => `the page image "${m.label ?? "image"}"`),
    ];
    if (usedBy.length) {
      return { ok: false, error: `Still used by ${usedBy.slice(0, 3).join(", ")}${usedBy.length > 3 ? ` and ${usedBy.length - 3} more` : ""}. Replace or remove it there first.` };
    }

    const removed = await db.storage.from(MEDIA_BUCKET).remove([item.path]);
    if (removed.error) throw new Error(`Couldn't delete the file: ${removed.error.message}`);
    const { error: delError } = await db.from("media").delete().eq("id", id);
    if (delError) throw new Error(delError.message);
    return { ok: true };
  });
}
