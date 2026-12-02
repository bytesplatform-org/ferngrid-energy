"use client";

/**
 * The sales CRM's records in the browser (accounts, deals, outreach, tasks,
 * marketing). They start from what the admin layout loaded from Supabase; each
 * change shows at once and is then saved to the database in the background, in
 * order. If a save fails, the error is shown and the records are reloaded from
 * the database, so the screen never drifts from what is stored.
 */
import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import type { SalesData } from "./sales";
import { reloadSales, saveSalesChanges, type SalesChanges } from "./sales-sync";

export type AdminState = { sales: SalesData };

const EMPTY: AdminState = {
  sales: { accounts: [], contacts: [], deals: [], activities: [], tasks: [], templates: [], sequences: [], enrollments: [], bookings: [], questionnaires: [], campaigns: [] },
};

let state: AdminState | null = null;
/** Whose records these are, so signing in as someone else starts fresh. */
let owner: string | null = null;
/** What the database holds as far as this browser knows (the last saved version). */
let saved: SalesData | null = null;
let flushQueued = false;
let chain: Promise<void> = Promise.resolve();
const listeners = new Set<() => void>();

const notify = () => listeners.forEach((l) => l());

/**
 * Hands the store the records the admin layout loaded. Only the first copy for
 * a signed-in admin is used: later layout renders may predate a save still in flight.
 */
export function initSales(who: string, sales: SalesData) {
  // Module state on the server would be shared between requests: browser only.
  if (typeof window === "undefined") return;
  if (state && owner === who) return;
  owner = who;
  state = { sales };
  saved = sales;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const current = () => state ?? EMPTY;

export function useAdmin(): AdminState {
  return useSyncExternalStore(subscribe, current, current);
}

const noopSubscribe = () => () => {};
/** False during SSR and hydration, true once running in the browser. */
export function useHydrated(): boolean {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

/* ---- saving ---------------------------------------------------------------- */

/** Records added or changed (a new object) and ids removed, list by list. */
function diff(prev: SalesData, next: SalesData): SalesChanges | null {
  const changes: SalesChanges = { upserts: {}, deletes: {} };
  let any = false;
  for (const key of Object.keys(next) as (keyof SalesData)[]) {
    const before = prev[key] as { id: string }[];
    const after = next[key] as { id: string }[];
    if (before === after) continue;
    const old = new Map(before.map((x) => [x.id, x]));
    const ids = new Set(after.map((x) => x.id));
    const up = after.filter((x) => old.get(x.id) !== x);
    const del = before.filter((x) => !ids.has(x.id)).map((x) => x.id);
    if (up.length) {
      changes.upserts[key] = up as unknown as Record<string, unknown>[];
      any = true;
    }
    if (del.length) {
      changes.deletes[key] = del;
      any = true;
    }
  }
  return any ? changes : null;
}

/** Saves everything changed since the last save. Several changes in one tick go as one request. */
function flush() {
  flushQueued = false;
  if (!state || !saved) return;
  const changes = diff(saved, state.sales);
  if (!changes) return;
  saved = state.sales;
  const who = owner;
  chain = chain.then(async () => {
    let res: Awaited<ReturnType<typeof saveSalesChanges>>;
    try {
      res = await saveSalesChanges(changes);
    } catch {
      res = { ok: false, error: "Couldn't reach the server." };
    }
    if (res.ok || owner !== who) return;
    toast.error("Change not saved", { description: res.error });
    const fresh = await reloadSales().catch(() => null);
    if (fresh?.ok && fresh.data && owner === who) {
      state = { sales: fresh.data };
      saved = fresh.data;
      notify();
    }
  });
}

/** Applies a change to the sales records (see sales-actions.ts) and saves it. */
export function updateSales(fn: (s: SalesData) => SalesData) {
  const s = current();
  const next = fn(s.sales);
  if (next === s.sales) return;
  state = { sales: next };
  notify();
  if (!flushQueued) {
    flushQueued = true;
    queueMicrotask(flush);
  }
}
