/**
 * Sales: the Balancing Authorities FernGrid sells to, their people, deals,
 * outreach and marketing. The records live in Supabase (sales_* tables, see
 * sales-db.ts); this file holds their types, labels and helpers.
 */
import { CONTACT, SITE } from "@/lib/content";
import { daysUntil } from "./utils";

/** NERC BAL-007-1 Near-Term ERAs become mandatory on this date. */
export const DEADLINE = "2027-04-01T00:00:00";
export const daysToDeadline = () => daysUntil(DEADLINE);

/* ---- vocabularies --------------------------------------------------------- */

export const STAGES = [
  { id: "new", label: "New lead", tone: "bg-zinc-400" },
  { id: "questionnaire-sent", label: "Questionnaire sent", tone: "bg-sky-500" },
  { id: "questionnaire-returned", label: "Questionnaire returned", tone: "bg-cyan-600" },
  { id: "consultation", label: "Consultation held", tone: "bg-violet-500" },
  { id: "demo", label: "FEST demo", tone: "bg-indigo-500" },
  { id: "proposal", label: "Proposal", tone: "bg-amber-500" },
  { id: "won", label: "Won", tone: "bg-emerald-500" },
  { id: "onboarding", label: "Onboarding", tone: "bg-[#4a6438]" },
  { id: "lost", label: "Lost", tone: "bg-red-400" },
] as const;
export type StageId = (typeof STAGES)[number]["id"];
export const OPEN_STAGES: StageId[] = ["new", "questionnaire-sent", "questionnaire-returned", "consultation", "demo", "proposal"];
export const WON_STAGES: StageId[] = ["won", "onboarding"];
export const stageLabel = (id: StageId) => STAGES.find((s) => s.id === id)?.label ?? id;
/** Chance of closing at each stage, for the weighted forecast. */
export const STAGE_PROBABILITY: Record<StageId, number> = {
  new: 0.05,
  "questionnaire-sent": 0.12,
  "questionnaire-returned": 0.25,
  consultation: 0.4,
  demo: 0.55,
  proposal: 0.7,
  won: 1,
  onboarding: 1,
  lost: 0,
};

export const PACKAGES = {
  basic: { label: "Basic", name: "Standard Software License", value: 45_000 },
  standard: { label: "Standard", name: "Software + Set Up Retainer", value: 85_000 },
  premium: { label: "Premium", name: "FernGrid Energy Run BAL-007-1 Studies", value: 160_000 },
  training: { label: "Training", name: "FEST / Power Systems Training", value: 18_000 },
  studies: { label: "Studies", name: "Steady State Power Systems Studies", value: 30_000 },
} as const;
export type PackageId = keyof typeof PACKAGES;

export const SOURCES = ["Website enquiry", "Referral", "Conference", "LinkedIn", "Outbound", "Questionnaire"] as const;
export type Source = (typeof SOURCES)[number];

export const READINESS = {
  "not-started": { label: "Not started", tone: "danger" },
  planning: { label: "Planning", tone: "warning" },
  "own-tool": { label: "Building own tool", tone: "info" },
  outsourced: { label: "Outsourced", tone: "secondary" },
  "on-fest": { label: "On FEST", tone: "success" },
} as const;
export type Readiness = keyof typeof READINESS;

export const REGIONS = ["WECC", "MRO", "NPCC", "RF", "SERC", "Texas RE"] as const;
export type Region = (typeof REGIONS)[number];

export const CONTACT_ROLES = ["Decision maker", "Champion", "Technical", "Procurement"] as const;
export type ContactRole = (typeof CONTACT_ROLES)[number];

/* ---- records ------------------------------------------------------------- */

export type Account = {
  id: string;
  name: string;
  region: Region;
  peakMw: number;
  /** Generation mix, largest first. */
  fuels: string[];
  /** Has oil/coal storage or dual-fuel units: FEST's strongest fit. */
  inventoried: boolean;
  readiness: Readiness;
  source: Source;
  website: string;
  notes: string;
  createdAt: string;
};

export type Contact = {
  id: string;
  accountId: string;
  name: string;
  title: string;
  email: string;
  phone: string;
  role: ContactRole;
};

export type Deal = {
  id: string;
  accountId: string;
  contactId: string;
  title: string;
  stage: StageId;
  package: PackageId;
  value: number;
  source: Source;
  expectedClose: string;
  createdAt: string;
  stageChangedAt: string;
  enquiryId?: string;
  lostReason?: string;
};

export type ActivityType = "email" | "call" | "meeting" | "note" | "stage" | "questionnaire" | "booking";
export type EmailStatus = "sent" | "opened" | "replied";

export type SalesActivity = {
  id: string;
  type: ActivityType;
  accountId: string;
  dealId?: string;
  contactId?: string;
  title: string;
  body?: string;
  at: string;
  /** Emails only. */
  subject?: string;
  templateId?: string;
  status?: EmailStatus;
};

export type Task = {
  id: string;
  title: string;
  due: string;
  done: boolean;
  priority: "high" | "normal";
  accountId?: string;
  dealId?: string;
};

export type Template = { id: string; name: string; category: string; subject: string; body: string };

export type SequenceStep = { day: number; kind: "email" | "task"; templateId?: string; title?: string };
export type Sequence = { id: string; name: string; description: string; active: boolean; steps: SequenceStep[] };

export type Enrollment = {
  id: string;
  sequenceId: string;
  contactId: string;
  /** Index of the next step. */
  step: number;
  status: "active" | "replied" | "finished" | "paused";
  startedAt: string;
};

export type Booking = {
  id: string;
  accountId: string;
  contactId: string;
  kind: "Consultation" | "FEST demo";
  at: string;
  status: "scheduled" | "held" | "no-show";
};

export type Questionnaire = { id: string; accountId: string; contactId: string; sentAt: string; returnedAt?: string };

export type Campaign = {
  id: string;
  name: string;
  channel: "Email" | "LinkedIn" | "Conference" | "Website";
  startedAt: string;
  reached: number;
  clicks: number;
  enquiries: number;
  deals: number;
};

export type SalesData = {
  accounts: Account[];
  contacts: Contact[];
  deals: Deal[];
  activities: SalesActivity[];
  tasks: Task[];
  templates: Template[];
  sequences: Sequence[];
  enrollments: Enrollment[];
  bookings: Booking[];
  questionnaires: Questionnaire[];
  campaigns: Campaign[];
};

/* ---- templates ------------------------------------------------------------ */

export const MERGE_FIELDS = ["firstName", "account", "daysToDeadline", "senderName", "phone"] as const;

/** Fills {{field}} placeholders for one contact. */
export function fillTemplate(text: string, contact: Contact | undefined, account: Account | undefined) {
  const values: Record<string, string> = {
    firstName: contact?.name.split(" ")[0] ?? "there",
    account: account?.name ?? "your team",
    daysToDeadline: String(Math.max(0, daysToDeadline())),
    senderName: SITE.shortName,
    phone: SITE.phone,
  };
  return text.replace(/\{\{(\w+)\}\}/g, (m, k: string) => values[k] ?? m);
}

/** Interests ticked on the contact form → the package to propose. */
export function packageForInterests(interests: number[]): PackageId {
  if (interests.includes(3)) return "premium";
  if (interests.includes(2)) return "standard";
  if (interests.includes(1) || interests.includes(0)) return "basic";
  if (interests.includes(6)) return "studies";
  if (interests.includes(4) || interests.includes(5)) return "training";
  return "basic";
}

/* ---- selectors ------------------------------------------------------------ */

export const openDeals = (s: SalesData) => s.deals.filter((d) => OPEN_STAGES.includes(d.stage));
export const wonDeals = (s: SalesData) => s.deals.filter((d) => WON_STAGES.includes(d.stage));
export const sum = (deals: Deal[]) => deals.reduce((t, d) => t + d.value, 0);
export const weighted = (deals: Deal[]) => deals.reduce((t, d) => t + d.value * STAGE_PROBABILITY[d.stage], 0);

/** FEST is the strongest fit where fuel is stored on site (oil, coal, dual fuel). */
export const festFit = (a: Account) => (a.inventoried ? (a.fuels.includes("Dual fuel") || a.fuels.includes("Oil") ? "Strong" : "Good") : "Moderate");

export const INTEREST_LABELS = CONTACT.form.interests;
