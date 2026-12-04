/**
 * The bulk-email audience: everyone the admin panel has an address for, merged
 * by email — website enquiries (any form), mailing-list sign-ups, and CRM
 * contacts (with their account's details). Pure functions, shared by the admin
 * page (live counts) and the server (which applies the same filters again
 * when sending). Unsubscribed people are listed but never receive bulk email.
 */

export const AUDIENCE_SOURCES = ["enquiry", "signup", "crm"] as const;
export type AudienceSource = (typeof AUDIENCE_SOURCES)[number];
export const SOURCE_LABEL: Record<AudienceSource, string> = { enquiry: "Website enquiry", signup: "Signed up", crm: "CRM contact" };

export type AudienceMember = {
  email: string;
  firstName: string;
  lastName: string;
  company: string;
  sources: AudienceSource[];
  /** Lists / campaigns they signed up for. */
  lists: string[];
  /** Forms they sent (ids). */
  forms: string[];
  interests: string[];
  /** Status of each of their enquiries. */
  statuses: string[];
  answers: { label: string; value: string }[];
  /** First time we heard of them. */
  firstSeen: string;
  lastEnquiryAt: string | null;
  // From the CRM (when the address belongs to a CRM contact).
  region: string | null;
  peakMw: number | null;
  fuels: string[];
  readiness: string | null;
  accountSource: string | null;
  role: string | null;
  title: string | null;
  dealStages: string[];
  booked: boolean;
  questionnaire: "returned" | "sent" | "none";
  // Bulk email history.
  unsubscribed: boolean;
  lastBulkAt: string | null;
  bulkCount: number;
};

export type AudienceFilters = {
  sources: string[];
  lists: string[];
  forms: string[];
  interests: string[];
  statuses: string[];
  /** One question from a form and the answers to match. */
  answer: { label: string; values: string[] } | null;
  regions: string[];
  readiness: string[];
  fuels: string[];
  roles: string[];
  dealStages: string[];
  peakMin: number | null;
  peakMax: number | null;
  booked: "any" | "yes" | "no";
  questionnaire: "any" | "returned" | "sent" | "none";
  /** First seen on or after / before (YYYY-MM-DD). */
  since: string | null;
  until: string | null;
  /** Leave out people who got a bulk email in the last N days. */
  skipEmailedDays: number | null;
  search: string;
  /** Addresses taken out by hand. */
  exclude: string[];
};

export const EMPTY_FILTERS: AudienceFilters = {
  sources: [],
  lists: [],
  forms: [],
  interests: [],
  statuses: [],
  answer: null,
  regions: [],
  readiness: [],
  fuels: [],
  roles: [],
  dealStages: [],
  peakMin: null,
  peakMax: null,
  booked: "any",
  questionnaire: "any",
  since: null,
  until: null,
  skipEmailedDays: null,
  search: "",
  exclude: [],
};

const strList = (v: unknown, max = 200) =>
  Array.isArray(v)
    ? [...new Set(v.filter((x): x is string => typeof x === "string").map((x) => x.slice(0, 300)))].slice(0, max)
    : [];
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() && Number.isFinite(Number(v)) ? Number(v) : null);
const date = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);

/** Filters from the browser (or a saved broadcast), with anything odd dropped. */
export function normalizeFilters(raw: unknown): AudienceFilters {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const a = r.answer && typeof r.answer === "object" ? (r.answer as Record<string, unknown>) : null;
  return {
    sources: strList(r.sources).filter((s) => (AUDIENCE_SOURCES as readonly string[]).includes(s)),
    lists: strList(r.lists),
    forms: strList(r.forms),
    interests: strList(r.interests),
    statuses: strList(r.statuses),
    answer: a && typeof a.label === "string" && a.label ? { label: a.label.slice(0, 300), values: strList(a.values) } : null,
    regions: strList(r.regions),
    readiness: strList(r.readiness),
    fuels: strList(r.fuels),
    roles: strList(r.roles),
    dealStages: strList(r.dealStages),
    peakMin: num(r.peakMin),
    peakMax: num(r.peakMax),
    booked: r.booked === "yes" || r.booked === "no" ? r.booked : "any",
    questionnaire: r.questionnaire === "returned" || r.questionnaire === "sent" || r.questionnaire === "none" ? r.questionnaire : "any",
    since: date(r.since),
    until: date(r.until),
    skipEmailedDays: num(r.skipEmailedDays),
    search: typeof r.search === "string" ? r.search.slice(0, 200) : "",
    exclude: strList(r.exclude, 10_000).map((e) => e.toLowerCase()),
  };
}

const any = (want: string[], have: string[]) => want.length === 0 || want.some((w) => have.includes(w));
const DAY = 86_400_000;

/** Whether a member fits the filters (unsubscribed people never do). Same answer in the browser and on the server. */
export function matches(m: AudienceMember, f: AudienceFilters, now = Date.now()): boolean {
  if (m.unsubscribed) return false;
  if (f.exclude.includes(m.email)) return false;
  if (!any(f.sources, m.sources)) return false;
  if (!any(f.lists, m.lists)) return false;
  if (!any(f.forms, m.forms)) return false;
  if (!any(f.interests, m.interests)) return false;
  if (!any(f.statuses, m.statuses)) return false;
  if (f.answer && f.answer.values.length && !m.answers.some((a) => a.label === f.answer!.label && f.answer!.values.some((v) => a.value.split("\n").includes(v)))) return false;
  if (!any(f.regions, m.region ? [m.region] : [])) return false;
  if (!any(f.readiness, m.readiness ? [m.readiness] : [])) return false;
  if (!any(f.fuels, m.fuels)) return false;
  if (!any(f.roles, m.role ? [m.role] : [])) return false;
  if (!any(f.dealStages, m.dealStages)) return false;
  if (f.peakMin !== null && (m.peakMw === null || m.peakMw < f.peakMin)) return false;
  if (f.peakMax !== null && (m.peakMw === null || m.peakMw > f.peakMax)) return false;
  if (f.booked !== "any" && (f.booked === "yes") !== m.booked) return false;
  if (f.questionnaire !== "any" && m.questionnaire !== f.questionnaire) return false;
  if (f.since && m.firstSeen.slice(0, 10) < f.since) return false;
  if (f.until && m.firstSeen.slice(0, 10) > f.until) return false;
  if (f.skipEmailedDays !== null && f.skipEmailedDays > 0 && m.lastBulkAt && now - Date.parse(m.lastBulkAt) < f.skipEmailedDays * DAY) return false;
  const q = f.search.trim().toLowerCase();
  if (q && ![m.email, `${m.firstName} ${m.lastName}`, m.company, m.title ?? ""].some((s) => s.toLowerCase().includes(q))) return false;
  return true;
}

/** How many filters are switched on (for the "Clear" button). */
export function activeFilterCount(f: AudienceFilters) {
  return (
    [f.sources, f.lists, f.forms, f.interests, f.statuses, f.regions, f.readiness, f.fuels, f.roles, f.dealStages].filter((x) => x.length).length +
    (f.answer?.values.length ? 1 : 0) +
    (f.peakMin !== null || f.peakMax !== null ? 1 : 0) +
    (f.booked !== "any" ? 1 : 0) +
    (f.questionnaire !== "any" ? 1 : 0) +
    (f.since || f.until ? 1 : 0) +
    (f.skipEmailedDays ? 1 : 0) +
    (f.search.trim() ? 1 : 0)
  );
}

export type Facet = { value: string; count: number };

/** The values present in the data, with how many people have each; filters only offer these. */
export function facets(members: AudienceMember[]) {
  const tally = (get: (m: AudienceMember) => (string | null)[]) => {
    const c = new Map<string, number>();
    for (const m of members) for (const v of new Set(get(m))) if (v) c.set(v, (c.get(v) ?? 0) + 1);
    return [...c.entries()].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
  };
  const questions = new Map<string, Map<string, number>>();
  for (const m of members)
    for (const a of m.answers)
      for (const v of a.value.split("\n").filter(Boolean)) {
        const q = questions.get(a.label) ?? new Map<string, number>();
        q.set(v, (q.get(v) ?? 0) + 1);
        questions.set(a.label, q);
      }
  return {
    sources: tally((m) => m.sources),
    lists: tally((m) => m.lists),
    forms: tally((m) => m.forms),
    interests: tally((m) => m.interests),
    statuses: tally((m) => m.statuses),
    regions: tally((m) => [m.region]),
    readiness: tally((m) => [m.readiness]),
    fuels: tally((m) => m.fuels),
    roles: tally((m) => [m.role]),
    dealStages: tally((m) => m.dealStages),
    // Only questions with a few distinct answers make useful filters (not free text).
    answers: [...questions.entries()]
      .filter(([, vals]) => vals.size >= 1 && vals.size <= 25)
      .map(([label, vals]) => ({ label, values: [...vals.entries()].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count) })),
    hasCrm: members.some((m) => m.sources.includes("crm")),
    hasPeak: members.some((m) => m.peakMw !== null),
  };
}

/* ---- placeholders --------------------------------------------------------- */

export const BULK_PLACEHOLDERS = ["{firstName}", "{lastName}", "{name}", "{company}", "{email}"] as const;

/** {firstName} etc. for one recipient; "there" when the first name is missing ("Hi there,"). */
export function fillBulk(text: string, r: { email: string; firstName: string; lastName: string; company: string }) {
  const map: Record<string, string> = {
    firstName: r.firstName || "there",
    lastName: r.lastName,
    name: `${r.firstName} ${r.lastName}`.trim() || "there",
    company: r.company,
    email: r.email,
  };
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in map ? map[k] : m));
}

export const BULK_LIMITS = { name: 120, subject: 200, body: 20_000 } as const;

export type BroadcastSummary = {
  id: string;
  name: string;
  subject: string;
  status: "sending" | "sent" | "cancelled";
  total: number;
  sent: number;
  failed: number;
  queued: number;
  campaignId: string | null;
  createdAt: string;
  createdByEmail: string | null;
  finishedAt: string | null;
};
