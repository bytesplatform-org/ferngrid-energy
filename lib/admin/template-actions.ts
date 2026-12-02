"use server";

import { serverClient } from "@/lib/supabase/server";
import { cleanBlockStyle } from "@/lib/site/sanitize";
import type { BlockStyle } from "@/lib/site/style";
import { adminAction, type ActionResult } from "./auth";

export type DesignTemplate = { id: string; name: string; style: BlockStyle; createdAt: string };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Saved designs (tag, animation, CSS) any admin can apply to another field. */
export async function listTemplates(): Promise<ActionResult<DesignTemplate[]>> {
  return adminAction(null, async () => {
    const db = await serverClient();
    const { data, error } = await db.from("design_templates").select("id, name, style, created_at").order("created_at", { ascending: false }).limit(200);
    if (error) throw new Error(error.message);
    const list: DesignTemplate[] = [];
    for (const r of data ?? []) {
      try {
        list.push({ id: r.id, name: r.name, style: cleanBlockStyle(r.style, { allowCss: true }) ?? {}, createdAt: r.created_at });
      } catch {
        /* skip unsafe */
      }
    }
    return { ok: true, data: list };
  });
}

/** Saves a block's design (not its text) as a named template. */
export async function createTemplate(name: string, raw: BlockStyle): Promise<ActionResult<DesignTemplate>> {
  return adminAction(null, async (admin) => {
    const clean = String(name ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
    if (!clean) return { ok: false, error: "Give the template a name." };
    let style: BlockStyle | null;
    try {
      style = cleanBlockStyle({ tag: raw?.tag, anim: raw?.anim, css: raw?.css }, { allowCss: admin.plan === "platinum" });
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : "Invalid design." };
    }
    if (!style) return { ok: false, error: "This field has no design to save yet: pick a tag, an animation or CSS first." };
    const db = await serverClient();
    const { data, error } = await db.from("design_templates").insert({ name: clean, style, created_by: admin.userId }).select("id, name, style, created_at").single();
    if (error) throw new Error(error.message);
    return { ok: true, data: { id: data.id, name: data.name, style, createdAt: data.created_at } };
  });
}

export async function deleteTemplate(id: string): Promise<ActionResult> {
  return adminAction(null, async () => {
    if (!UUID_RE.test(id)) return { ok: false, error: "Unknown template." };
    const db = await serverClient();
    const { error } = await db.from("design_templates").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
}
