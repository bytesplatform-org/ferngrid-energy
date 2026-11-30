"use client";

/**
 * Demo data store for the admin panel. Everything lives in this browser's
 * localStorage: saving a page here does NOT change the website. When Supabase is
 * connected, these functions become database reads/writes with the same shapes.
 */
import { useSyncExternalStore } from "react";
import { defaultContent, type ContentPageId, type SiteContent } from "./site-content";
import { sampleEnquiries, type Enquiry, type EnquiryStatus } from "./enquiries";
import { dayKey, weekKey } from "./plans";
import { sampleSales, type SalesData } from "./sales";

const STORAGE_KEY = "fg_admin_demo_v1";

export type ActivityItem = {
  id: string;
  page: ContentPageId | "enquiries";
  title: string;
  at: string;
};

export type AdminState = {
  /** Fingerprint of lib/content.ts when the state was created; a change resets saved copy. */
  seed: string;
  content: SiteContent;
  savedAt: Partial<Record<ContentPageId, string>>;
  activity: ActivityItem[];
  enquiries: Enquiry[];
  /** What capped plans have used: pages whose text was saved, per day; image changes, per week (Monday). */
  usage: { pages: Record<string, ContentPageId[]>; images: Record<string, number> };
  /** Accounts, deals, outreach and marketing. */
  sales: SalesData;
};

function hash(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

/** Bump when the starting records change shape, so browsers drop older saved data. */
const DATA_VERSION = "sales-2";
const SEED = hash(JSON.stringify(defaultContent()) + DATA_VERSION);

function freshState(): AdminState {
  const enquiries = sampleEnquiries();
  return { seed: SEED, content: defaultContent(), savedAt: {}, activity: [], enquiries, usage: { pages: {}, images: {} }, sales: sampleSales(enquiries) };
}

function load(): AdminState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as AdminState;
      if (saved?.seed === SEED && saved.content && Array.isArray(saved.enquiries)) {
        return { ...saved, usage: saved.usage ?? { pages: {}, images: {} }, sales: saved.sales ?? sampleSales(saved.enquiries) };
      }
    }
  } catch {
    /* private mode or corrupt JSON: fall through to fresh data */
  }
  return freshState();
}

let state: AdminState | null = null;
let serverState: AdminState | null = null;
const listeners = new Set<() => void>();

function current(): AdminState {
  state ??= load();
  return state;
}

function commit(next: AdminState) {
  state = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* quota or disabled storage: keep the in-memory copy */
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      state = load();
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useAdmin(): AdminState {
  return useSyncExternalStore(subscribe, current, () => (serverState ??= freshState()));
}

const noopSubscribe = () => () => {};
/** False during SSR and hydration, true once running in the browser. */
export function useHydrated(): boolean {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

function activity(page: ActivityItem["page"], title: string): ActivityItem {
  return { id: `act-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, page, title, at: new Date().toISOString() };
}

/* ---- content ----------------------------------------------------------- */

/** `usage`: what this save uses up on a capped plan (text changed on the page; images replaced). */
export function saveContent(page: ContentPageId, content: SiteContent, summary: string, usage?: { text: boolean; images: number }) {
  const s = current();
  const day = dayKey();
  const week = weekKey();
  const today = s.usage.pages[day] ?? [];
  commit({
    ...s,
    content,
    savedAt: { ...s.savedAt, [page]: new Date().toISOString() },
    activity: [activity(page, summary), ...s.activity].slice(0, 30),
    usage: {
      // keep only the current day and week
      pages: { [day]: usage?.text && !today.includes(page) ? [...today, page] : today },
      images: { [week]: (s.usage.images[week] ?? 0) + (usage?.images ?? 0) },
    },
  });
}

export const pagesToday = (s: AdminState) => s.usage.pages[dayKey()] ?? [];
export const imagesThisWeek = (s: AdminState) => s.usage.images[weekKey()] ?? 0;

export function resetDemo() {
  commit(freshState());
}

/* ---- enquiries --------------------------------------------------------- */

export function setEnquiryStatus(id: string, status: EnquiryStatus) {
  const s = current();
  commit({ ...s, enquiries: s.enquiries.map((e) => (e.id === id ? { ...e, status } : e)) });
}

export function markAllEnquiriesRead() {
  const s = current();
  commit({ ...s, enquiries: s.enquiries.map((e) => (e.status === "new" ? { ...e, status: "read" } : e)) });
}

export function deleteEnquiry(id: string) {
  const s = current();
  const e = s.enquiries.find((x) => x.id === id);
  commit({
    ...s,
    enquiries: s.enquiries.filter((x) => x.id !== id),
    activity: e ? [activity("enquiries", `Deleted enquiry from ${e.firstName} ${e.lastName}`), ...s.activity].slice(0, 30) : s.activity,
  });
}

/* ---- sales ------------------------------------------------------------- */

/** Applies a change to the sales records (see sales-actions.ts). */
export function updateSales(fn: (s: SalesData) => SalesData) {
  const s = current();
  commit({ ...s, sales: fn(s.sales) });
}

/** Links a website enquiry to the deal created from it. */
export function markEnquiryConverted(id: string) {
  const s = current();
  commit({ ...s, enquiries: s.enquiries.map((e) => (e.id === id && e.status === "new" ? { ...e, status: "read" } : e)) });
}

export function unreadCount(s: AdminState) {
  return s.enquiries.filter((e) => e.status === "new").length;
}
