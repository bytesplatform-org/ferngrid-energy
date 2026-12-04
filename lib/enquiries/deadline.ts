import type { EnquiryRecord } from "./types";

/**
 * Deadlines in the enquiry inbox. A new enquiry should get a reply within
 * REPLY_WITHIN_HOURS of arriving; any open enquiry can also carry a follow-up
 * date. The one that comes first is what the inbox shows. Closed: none.
 */
export const REPLY_WITHIN_HOURS = 24;

const HOUR = 3600_000;
const DAY = 24 * HOUR;

export type Due = { at: string; kind: "reply" | "follow-up" };
export type Urgency = "overdue" | "today" | "soon" | "later";

export function replyDueAt(e: Pick<EnquiryRecord, "createdAt">): string {
  return new Date(Date.parse(e.createdAt) + REPLY_WITHIN_HOURS * HOUR).toISOString();
}

export function dueOf(e: Pick<EnquiryRecord, "status" | "createdAt" | "followUpAt">): Due | null {
  if (e.status === "closed") return null;
  const followUp: Due | null = e.followUpAt ? { at: e.followUpAt, kind: "follow-up" } : null;
  if (e.status !== "new") return followUp;
  const reply: Due = { at: replyDueAt(e), kind: "reply" };
  return followUp && followUp.at < reply.at ? followUp : reply;
}

const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export function urgencyOf(at: string, now: number): Urgency {
  const t = Date.parse(at);
  if (t <= now) return "overdue";
  if (sameDay(new Date(t), new Date(now)) || t - now < 6 * HOUR) return "today";
  if (t - now < 3 * DAY) return "soon";
  return "later";
}

/** "3h", "2d": how far from now, rounded the way people say it. */
function span(ms: number) {
  const h = Math.abs(ms) / HOUR;
  if (h < 1) return `${Math.max(1, Math.round(h * 60))}m`;
  if (h < 48) return `${Math.round(h)}h`;
  return `${Math.round(h / 24)}d`;
}

function when(at: string, now: number) {
  const d = new Date(at);
  const n = new Date(now);
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  if (sameDay(d, n)) return `today ${time}`;
  if (sameDay(d, new Date(now + DAY))) return `tomorrow ${time}`;
  if (Date.parse(at) - now < 6 * DAY) return d.toLocaleDateString("en-US", { weekday: "short" });
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** Short text for a chip: "Reply overdue 3h", "Reply in 5h", "Follow up tomorrow 9:00 AM". */
export function dueLabel(due: Due, now: number): string {
  const ms = Date.parse(due.at) - now;
  if (due.kind === "reply") return ms <= 0 ? `Reply overdue ${span(ms)}` : `Reply in ${span(ms)}`;
  return ms <= 0 ? `Follow-up overdue ${span(ms)}` : `Follow up ${when(due.at, now)}`;
}

/** Quick follow-up dates: 9 AM local time, n days from today (Monday for "next week"). */
export function followUpPreset(kind: "tomorrow" | "3days" | "nextWeek", now = Date.now()): string {
  const d = new Date(now);
  if (kind === "tomorrow") d.setDate(d.getDate() + 1);
  else if (kind === "3days") d.setDate(d.getDate() + 3);
  else d.setDate(d.getDate() + (((8 - d.getDay()) % 7) || 7));
  d.setHours(9, 0, 0, 0);
  return d.toISOString();
}

/** Sort key for "Most urgent": earliest deadline first, then those without one (newest first). */
export function urgentFirst(a: EnquiryRecord, b: EnquiryRecord) {
  const da = dueOf(a)?.at;
  const db = dueOf(b)?.at;
  if (da && db) return da.localeCompare(db);
  if (da) return -1;
  if (db) return 1;
  return b.createdAt.localeCompare(a.createdAt);
}
