import type { Enquiry } from "@/lib/admin/enquiries";
import { INTERESTS } from "@/lib/admin/enquiries";
import { daysAgo, startOfDay } from "@/lib/admin/utils";

const DAY = 86_400_000;

export type TrendRange = "7D" | "30D" | "90D" | "1Y";
const RANGE_DAYS: Record<TrendRange, number> = { "7D": 7, "30D": 30, "90D": 90, "1Y": 365 };

/** Enquiries per day (7D/30D) or per week (90D/1Y), oldest first. */
export function enquirySeries(enquiries: Enquiry[], range: TrendRange) {
  const days = RANGE_DAYS[range];
  const bucket = days > 30 ? 7 : 1;
  const today = startOfDay(Date.now());
  const n = Math.ceil(days / bucket);
  const points = Array.from({ length: n }, (_, i) => ({ date: today - (n - 1 - i) * bucket * DAY, value: 0 }));
  for (const e of enquiries) {
    const ago = daysAgo(e.receivedAt);
    if (ago < 0 || ago >= n * bucket) continue;
    points[n - 1 - Math.floor(ago / bucket)].value += 1;
  }
  return { points, bucket };
}

export function dashboardMetrics(enquiries: Enquiry[]) {
  const within = (from: number, to: number) => enquiries.filter((e) => daysAgo(e.receivedAt) >= from && daysAgo(e.receivedAt) < to).length;
  const weekly = Array.from({ length: 8 }, (_, i) => within((7 - i) * 7, (8 - i) * 7));
  const daily = Array.from({ length: 14 }, (_, i) => within(13 - i, 14 - i));
  const replied = enquiries.filter((e) => e.status === "replied").length;
  return {
    last30: within(0, 30),
    prev30: within(30, 60),
    unread: enquiries.filter((e) => e.status === "new").length,
    today: within(0, 1),
    weekly,
    daily,
    replyRate: enquiries.length ? Math.round((replied / enquiries.length) * 100) : 0,
    awaiting: enquiries.filter((e) => e.status !== "replied").length,
  };
}

export function interestBreakdown(enquiries: Enquiry[]) {
  return INTERESTS.map((label, i) => ({ index: i, label, count: enquiries.filter((e) => e.interests.includes(i)).length }))
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count);
}
