/**
 * What each plan can do in the admin panel. Platinum: everything. Gold: text on
 * 2 pages a day, 5 non-banner image changes a week, phone and email; the rest is
 * locked. The plan comes from the signed session (see session.ts / proxy.ts).
 */
import type { ContentPageId, MediaKey } from "./site-content";
import type { Path } from "./utils";

export type Plan = "platinum" | "gold";
export const isPlan = (v: unknown): v is Plan => v === "platinum" || v === "gold";

/** Readable copy of the signed session's plan, for the admin UI (proxy.ts keeps it in step). */
export const PLAN_COOKIE = "fg_admin_plan";

export const PLAN_INFO: Record<Plan, { label: string; price: string; tagline: string }> = {
  platinum: { label: "Platinum", price: "$1,000", tagline: "Full access" },
  gold: { label: "Gold", price: "$600", tagline: "Partial control" },
};

/** Upsell shown on everything Gold can't do. */
export const UPGRADE_NOTE = "Every limit on Gold is a future paid request. Platinum removes every limit and unlocks the whole admin panel for $400 more.";

/** Hero images and the hero video ("banners"): locked on Gold. */
export const BANNER_KEYS: readonly MediaKey[] = [
  "heroVideo",
  "heroPoster",
  "aboutBanner",
  "nercHero",
  "festHero",
  "faqHero",
  "contactBanner",
];

type Area = "dashboard" | "enquiries" | "sales";

export const LIMITS = {
  gold: { pagesPerDay: 2, imagesPerWeek: 5 },
} as const;

/** Whole sections of the admin a plan can't open. */
export function areaLocked(plan: Plan, area: Area) {
  return plan === "gold" && (area === "dashboard" || area === "enquiries" || area === "sales");
}

/** Editor tabs a plan can't open (by page and tab id). */
export function tabLocked(plan: Plan, page: ContentPageId, tab: string) {
  return plan === "gold" && page === "settings" && tab !== "business";
}

/** Single fields a plan can't change. On Gold, Site Settings allows phone and email only. */
const GOLD_LOCKED_PATHS: Path[] = [
  ["site", "name"],
  ["site", "shortName"],
  ["nav"],
  ["home", "closing"],
  ["home", "footer"],
  ...BANNER_KEYS.map((k) => ["media", k] as Path),
  ["media", "closingPhoto"],
  ["media", "logoMark"],
  ["media", "logoMarkPaper"],
  ["media", "logoLockup"],
  ["media", "ogImage"],
];

export function pathLocked(plan: Plan, path: Path) {
  if (plan !== "gold") return false;
  return GOLD_LOCKED_PATHS.some((p) => p.every((seg, i) => path[i] === seg));
}

/** Pages whose text counts toward Gold's "2 pages a day" (not Site Settings). */
export const isTextPage = (page: ContentPageId) => page !== "settings";

/* ---- usage windows ------------------------------------------------------- */

const pad = (n: number) => String(n).padStart(2, "0");
const dateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const dayKey = (now = new Date()) => dateKey(now);

/** Monday of the current week. */
export function weekKey(now = new Date()) {
  const d = new Date(now);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return dateKey(d);
}
