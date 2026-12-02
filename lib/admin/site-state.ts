import type { BlockStyle } from "@/lib/site/style";
import type { ContentPageId, SiteContent } from "./site-content";

/** A saved page-copy change, for the dashboard and history. */
export type ActivityItem = { id: string; page: ContentPageId; title: string; at: string };

/** The page copy as the admin edits it: saved content, block styles, history and the Gold plan's usage. */
export type SiteState = {
  content: SiteContent;
  styles: Record<string, BlockStyle>;
  savedAt: Partial<Record<ContentPageId, string>>;
  activity: ActivityItem[];
  /** This admin's usage: pages whose text was saved today (UTC), image changes this week (from Monday, UTC). */
  usage: { pagesToday: ContentPageId[]; imagesThisWeek: number };
};

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;

/** Start of today and of this week (Monday), UTC, as ISO strings. */
export function usageWindows(now = new Date()) {
  const day = new Date(`${ymd(now)}T00:00:00Z`);
  const week = new Date(day);
  week.setUTCDate(week.getUTCDate() - ((week.getUTCDay() + 6) % 7));
  return { day: day.toISOString(), week: week.toISOString() };
}
