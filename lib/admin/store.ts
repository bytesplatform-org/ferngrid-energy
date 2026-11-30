"use client";

/**
 * Demo data store for the admin panel. Everything lives in this browser's
 * localStorage: saving a page here does NOT change the website. When Supabase is
 * connected, these functions become database reads/writes with the same shapes.
 */
import { useSyncExternalStore } from "react";
import { defaultContent, type ContentPageId, type SiteContent } from "./site-content";
import { sampleEnquiries, type Enquiry, type EnquiryStatus } from "./enquiries";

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
};

function hash(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

const SEED = hash(JSON.stringify(defaultContent()));

function freshState(): AdminState {
  return { seed: SEED, content: defaultContent(), savedAt: {}, activity: [], enquiries: sampleEnquiries() };
}

function load(): AdminState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as AdminState;
      if (saved?.seed === SEED && saved.content && Array.isArray(saved.enquiries)) return saved;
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

export function saveContent(page: ContentPageId, content: SiteContent, summary: string) {
  const s = current();
  commit({
    ...s,
    content,
    savedAt: { ...s.savedAt, [page]: new Date().toISOString() },
    activity: [activity(page, summary), ...s.activity].slice(0, 30),
  });
}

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

export function unreadCount(s: AdminState) {
  return s.enquiries.filter((e) => e.status === "new").length;
}
