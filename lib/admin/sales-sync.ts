"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { serverClient } from "@/lib/supabase/server";
import type { SalesData } from "./sales";
import { SALES_TABLES, SAVE_ORDER, loadSales, toRow, type SalesKey } from "./sales-db";
import { adminAction, type ActionResult } from "./auth";

/** What changed in the browser since the last save: records to write and ids to delete, per list. */
export type SalesChanges = {
  upserts: Partial<Record<SalesKey, Record<string, unknown>[]>>;
  deletes: Partial<Record<SalesKey, string[]>>;
};

const MAX_ROWS = 2000;
const isKey = (k: string): k is SalesKey => Object.hasOwn(SALES_TABLES, k);
const isId = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 64;

/** Saves the sales records changed in the admin panel. The database's checks and RLS (Platinum only) still apply. */
export async function saveSalesChanges(changes: SalesChanges): Promise<ActionResult> {
  return adminAction("sales", async () => {
    const upserts = changes?.upserts ?? {};
    const deletes = changes?.deletes ?? {};
    const keys = [...Object.keys(upserts), ...Object.keys(deletes)];
    if (!keys.every(isKey)) return { ok: false, error: "Invalid request." };
    const total = SAVE_ORDER.reduce((n, k) => n + (upserts[k]?.length ?? 0) + (deletes[k]?.length ?? 0), 0);
    if (total > MAX_ROWS) return { ok: false, error: "Too many changes at once." };

    const db = (await serverClient()) as unknown as SupabaseClient;

    for (const key of SAVE_ORDER) {
      const items = upserts[key];
      if (!items?.length) continue;
      if (!items.every((i) => i && typeof i === "object" && isId(i.id))) return { ok: false, error: "Invalid request." };
      const spec = SALES_TABLES[key];
      const { error } = await db.from(spec.table).upsert(items.map((i) => toRow(spec, i)));
      if (error) throw new Error(friendly(error.message));
    }
    for (const key of [...SAVE_ORDER].reverse()) {
      const ids = deletes[key];
      if (!ids?.length) continue;
      if (!ids.every(isId)) return { ok: false, error: "Invalid request." };
      const { error } = await db.from(SALES_TABLES[key].table).delete().in("id", ids);
      if (error) throw new Error(friendly(error.message));
    }
    return { ok: true };
  });
}

/** A fresh copy of every sales record (after a failed save, to get back in step with the database). */
export async function reloadSales(): Promise<ActionResult<SalesData>> {
  return adminAction("sales", async () => ({ ok: true, data: await loadSales() }));
}

function friendly(message: string) {
  if (/row-level security/i.test(message)) return "Your plan doesn't include the sales CRM.";
  if (/violates check constraint/i.test(message)) return "One of the values isn't allowed (too long, or not one of the options).";
  if (/violates foreign key/i.test(message)) return "It refers to a record that no longer exists. Reload the page.";
  return message;
}
