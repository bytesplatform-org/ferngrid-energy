/**
 * Sales: the Balancing Authorities FernGrid sells to, their people, deals,
 * outreach and marketing. All organisations and people here are fictional;
 * emails use the reserved `.example` domain.
 */
import { CONTACT, SITE } from "@/lib/content";
import { sampleEnquiries, type Enquiry } from "./enquiries";
import { daysUntil, isoOffset } from "./utils";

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

const TEMPLATES: Template[] = [
  {
    id: "tpl-questionnaire",
    name: "Questionnaire offer",
    category: "Lead magnet",
    subject: "A head start on {{account}}'s Near-Term ERA assumptions",
    body: "Hi {{firstName}},\n\nFrom April 2027, NERC BAL-007-1 requires Balancing Authorities to run Near-Term Energy Reliability Assessments. Most teams we speak with find the hardest part is agreeing the study assumptions: base case, contingency scenarios, fuel survey inputs.\n\nWe've put together a free Near-Term ERA Assumptions Questionnaire that walks your team through exactly those decisions. Would it be useful if I sent it over for {{account}}?\n\nBest,\n{{senderName}}",
  },
  {
    id: "tpl-questionnaire-follow-up",
    name: "Questionnaire follow-up",
    category: "Lead magnet",
    subject: "Did the ERA questionnaire help?",
    body: "Hi {{firstName}},\n\nChecking in on the Near-Term ERA Assumptions Questionnaire. If any of the scenario questions raised more questions than answers, that's normal: they're the ones we usually work through in a 30-minute technical consultation.\n\nHappy to walk through your answers whenever suits.\n\n{{senderName}}",
  },
  {
    id: "tpl-consultation",
    name: "Consultation invite",
    category: "Meeting",
    subject: "30 minutes on {{account}}'s BAL-007-1 workflow",
    body: "Hi {{firstName}},\n\nWould a 30-minute technical consultation be useful? We'd review your current Near-Term ERA workflow, where fuel inventory and natural gas constraints come in, and what your team would need to run studies in-house versus with support.\n\nReply with a couple of times that work, or call us on {{phone}}.\n\n{{senderName}}",
  },
  {
    id: "tpl-deadline",
    name: "Deadline reminder",
    category: "Nurture",
    subject: "{{daysToDeadline}} days until BAL-007-1 Near-Term ERAs",
    body: "Hi {{firstName}},\n\nThere are {{daysToDeadline}} days until Balancing Authorities must run Near-Term ERAs under NERC BAL-007-1.\n\nUnlike traditional capacity studies, Near-Term ERAs check whether there's enough energy for every hour of the study period, including fuel that depletes over time. FEST was built specifically for that: it tracks on-site oil and coal inventory, models deliveries, and flags potential Energy Emergencies.\n\nIf {{account}} is still deciding how to approach it, I'd be glad to help.\n\n{{senderName}}",
  },
  {
    id: "tpl-post-demo",
    name: "Post-demo follow-up",
    category: "Deal",
    subject: "FEST next steps for {{account}}",
    body: "Hi {{firstName}},\n\nThank you for your time on the FEST demo. As promised, a quick recap:\n\n• FEST builds hourly generation dispatches that meet demand and reserves\n• It accounts for interface limits, demand response, fuel storage, gas pipeline scarcity and temperature limits\n• Results are assessed for potential Energy Emergencies under BAL-007-1\n\nI'll follow up with package options. Let me know if anyone else on your team should see a walkthrough.\n\n{{senderName}}",
  },
  {
    id: "tpl-proposal",
    name: "Package options",
    category: "Deal",
    subject: "FEST package options for {{account}}",
    body: "Hi {{firstName}},\n\nBased on our conversations, here are the three ways teams like {{account}} work with us:\n\n• Basic: one-year FEST license, your SME runs the Near-Term ERAs\n• Standard: license plus set-up retainer months to automate your study inputs\n• Premium: FernGrid Energy runs your BAL-007-1 Near-Term ERAs for the year\n\nEach includes 10 free hours of support. Happy to talk through which fits best.\n\n{{senderName}}",
  },
];

const SEQUENCES: Sequence[] = [
  {
    id: "seq-questionnaire",
    name: "Questionnaire offer",
    description: "Offer the free ERA questionnaire, follow up, then invite to a consultation.",
    active: true,
    steps: [
      { day: 0, kind: "email", templateId: "tpl-questionnaire" },
      { day: 5, kind: "email", templateId: "tpl-questionnaire-follow-up" },
      { day: 9, kind: "task", title: "Call to offer a consultation" },
      { day: 12, kind: "email", templateId: "tpl-consultation" },
    ],
  },
  {
    id: "seq-deadline",
    name: "Deadline countdown",
    description: "For Balancing Authorities who haven't engaged yet: the April 2027 deadline, then the questionnaire.",
    active: true,
    steps: [
      { day: 0, kind: "email", templateId: "tpl-deadline" },
      { day: 7, kind: "email", templateId: "tpl-questionnaire" },
      { day: 14, kind: "email", templateId: "tpl-consultation" },
    ],
  },
  {
    id: "seq-post-demo",
    name: "After the FEST demo",
    description: "Recap the demo, check in on questions, then send package options.",
    active: false,
    steps: [
      { day: 0, kind: "email", templateId: "tpl-post-demo" },
      { day: 3, kind: "task", title: "Check in on proposal questions" },
      { day: 7, kind: "email", templateId: "tpl-proposal" },
    ],
  },
];

/* ---- starting records ----------------------------------------------------- */

type AccountSeed = [name: string, region: Region, peakMw: number, fuels: string[], inventoried: boolean, readiness: Readiness, source: Source, ageDays: number];

const ACCOUNTS: AccountSeed[] = [
  ["Ridgeline Electric Cooperative", "WECC", 1850, ["Gas", "Hydro", "Wind"], false, "planning", "Website enquiry", 1],
  ["Lakeshore Power Authority", "MRO", 4200, ["Coal", "Gas", "Wind"], true, "planning", "Website enquiry", 1],
  ["High Plains Balancing Area", "MRO", 6100, ["Coal", "Gas", "Wind"], true, "not-started", "Website enquiry", 2],
  ["Cascade Valley Municipal Utilities", "WECC", 950, ["Hydro", "Gas"], false, "planning", "Website enquiry", 22],
  ["Mesa Verde Energy Cooperative", "WECC", 1300, ["Gas", "Solar", "Coal"], true, "not-started", "Website enquiry", 24],
  ["Tri-County Energy Services", "SERC", 2400, ["Gas", "Oil", "Nuclear"], true, "planning", "Website enquiry", 26],
  ["Granite State Grid Partners", "NPCC", 3800, ["Gas", "Oil", "Dual fuel"], true, "own-tool", "Website enquiry", 40],
  ["Pinewood Public Power District", "MRO", 1100, ["Coal", "Wind"], true, "not-started", "Website enquiry", 30],
  ["Harbor City Light & Power", "NPCC", 700, ["Oil", "Dual fuel", "Gas"], true, "planning", "Website enquiry", 35],
  ["Blue River Generation", "WECC", 600, ["Gas", "Hydro"], false, "not-started", "Website enquiry", 38],
  ["Northfield Transmission Co.", "RF", 5200, ["Gas", "Coal", "Nuclear"], true, "own-tool", "Conference", 70],
  ["Summit Valley Electric", "SERC", 3300, ["Gas", "Coal", "Hydro"], true, "on-fest", "Referral", 95],
  ["Prairie Wind Cooperative", "MRO", 2100, ["Wind", "Gas", "Coal"], true, "outsourced", "LinkedIn", 85],
  ["Coastal Plains Power", "SERC", 4700, ["Gas", "Oil", "Dual fuel"], true, "planning", "Outbound", 50],
  ["Silver Lake Utilities", "RF", 1600, ["Gas", "Coal"], true, "not-started", "Outbound", 6],
  ["Redwood Grid Operations", "WECC", 5600, ["Gas", "Hydro", "Solar"], false, "own-tool", "Conference", 64],
  ["Ironwood Energy Partners", "Texas RE", 7400, ["Gas", "Wind", "Solar"], false, "planning", "LinkedIn", 33],
  ["Bayside Municipal Power", "NPCC", 520, ["Oil", "Gas", "Dual fuel"], true, "not-started", "Outbound", 12],
  ["Great Lakes Interchange Authority", "RF", 9800, ["Coal", "Gas", "Nuclear", "Dual fuel"], true, "planning", "Conference", 58],
  ["Sierra Basin Power Pool", "WECC", 3100, ["Gas", "Hydro"], false, "not-started", "Outbound", 9],
  ["Appalachian Ridge Electric", "SERC", 2700, ["Coal", "Gas"], true, "on-fest", "Referral", 80],
  ["Delta Plains Cooperative", "SERC", 1450, ["Gas", "Oil"], true, "not-started", "LinkedIn", 4],
];

const slug = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const FIRST = ["Alex", "Morgan", "Jordan", "Casey", "Taylor", "Riley", "Avery", "Quinn", "Jamie", "Drew", "Hannah", "Victor", "Nadia", "Owen", "Leah", "Samir", "Elise", "Marco", "Ruth", "Kenji"];
const LAST = ["Foster", "Nguyen", "Patel", "Reyes", "Carter", "Bishop", "Hughes", "Moreau", "Sato", "Keller", "Dunn", "Alvarez", "Price", "Ward", "Castillo", "Byrne", "Lund", "Okoro", "Hale", "Ferris"];
const TITLES: [string, ContactRole][] = [
  ["Director, Reliability Compliance", "Decision maker"],
  ["Manager, Operations Planning", "Champion"],
  ["Senior Power Systems Engineer", "Technical"],
  ["Procurement Lead", "Procurement"],
];

/** Interests ticked on the contact form → the package to propose. */
export function packageForInterests(interests: number[]): PackageId {
  if (interests.includes(3)) return "premium";
  if (interests.includes(2)) return "standard";
  if (interests.includes(1) || interests.includes(0)) return "basic";
  if (interests.includes(6)) return "studies";
  if (interests.includes(4) || interests.includes(5)) return "training";
  return "basic";
}

type DealSeed = { account: string; stage: StageId; pkg: PackageId; age: number; inStage: number; close: number; lost?: string; title?: string };

const DEALS: DealSeed[] = [
  { account: "Cascade Valley Municipal Utilities", stage: "questionnaire-returned", pkg: "standard", age: 22, inStage: 3, close: 75 },
  { account: "Mesa Verde Energy Cooperative", stage: "proposal", pkg: "training", age: 24, inStage: 5, close: 20, title: "Power systems training for operations hires" },
  { account: "Tri-County Energy Services", stage: "questionnaire-sent", pkg: "basic", age: 4, inStage: 4, close: 110 },
  { account: "Granite State Grid Partners", stage: "demo", pkg: "standard", age: 40, inStage: 6, close: 45 },
  { account: "Pinewood Public Power District", stage: "consultation", pkg: "studies", age: 30, inStage: 8, close: 40, title: "Interconnection steady state study" },
  { account: "Harbor City Light & Power", stage: "consultation", pkg: "training", age: 11, inStage: 2, close: 50, title: "FEST and power systems training" },
  { account: "Blue River Generation", stage: "lost", pkg: "basic", age: 38, inStage: 30, close: -20, lost: "Generator owner, not a BA. Referred us to their Balancing Authority." },
  { account: "Northfield Transmission Co.", stage: "proposal", pkg: "premium", age: 70, inStage: 9, close: 30 },
  { account: "Summit Valley Electric", stage: "onboarding", pkg: "standard", age: 95, inStage: 18, close: -25 },
  { account: "Prairie Wind Cooperative", stage: "lost", pkg: "standard", age: 85, inStage: 40, close: -40, lost: "Chose to extend their existing consultant's contract." },
  { account: "Coastal Plains Power", stage: "demo", pkg: "premium", age: 50, inStage: 4, close: 55 },
  { account: "Silver Lake Utilities", stage: "new", pkg: "basic", age: 6, inStage: 6, close: 120 },
  { account: "Ironwood Energy Partners", stage: "consultation", pkg: "standard", age: 33, inStage: 12, close: 70 },
  { account: "Bayside Municipal Power", stage: "questionnaire-sent", pkg: "basic", age: 12, inStage: 10, close: 90 },
  { account: "Great Lakes Interchange Authority", stage: "proposal", pkg: "premium", age: 58, inStage: 6, close: 25 },
  { account: "Appalachian Ridge Electric", stage: "won", pkg: "premium", age: 80, inStage: 3, close: -3 },
  { account: "Delta Plains Cooperative", stage: "new", pkg: "basic", age: 4, inStage: 4, close: 120 },
  { account: "Redwood Grid Operations", stage: "questionnaire-returned", pkg: "basic", age: 64, inStage: 15, close: 85 },
];

const NOTES: Record<string, string> = {
  "Granite State Grid Partners": "Current resource adequacy tool doesn't track oil inventory. Team is prototyping in Python but worried about maintaining it.",
  "Northfield Transmission Co.": "Met at the regional reliability conference. Compliance team wants an outside party to run the first year of studies.",
  "Great Lakes Interchange Authority": "Large dual-fuel fleet; fuel survey process is manual today. Strong Premium fit.",
  "Summit Valley Electric": "Signed Standard. Retainer months focused on automating fuel survey imports.",
  "Coastal Plains Power": "Several oil-backed units on the coast; worried about winter delivery constraints.",
};

export function sampleSales(enquiries: Enquiry[] = sampleEnquiries()): SalesData {
  const accounts: Account[] = ACCOUNTS.map(([name, region, peakMw, fuels, inventoried, readiness, source, age], i) => ({
    id: `acc-${i + 1}`,
    name,
    region,
    peakMw,
    fuels,
    inventoried,
    readiness,
    source,
    website: `https://www.${slug(name).split("-").slice(0, 2).join("")}.example`,
    notes: NOTES[name] ?? "",
    createdAt: isoOffset(-age, 9),
  }));
  const byName = new Map(accounts.map((a) => [a.name, a]));

  // People: the enquirer first (where there is one), then two colleagues.
  const contacts: Contact[] = [];
  let n = 0;
  for (const a of accounts) {
    const enq = enquiries.find((e) => e.business === a.name);
    const domain = enq?.email.split("@")[1] ?? `${slug(a.name).split("-")[0]}.example`;
    if (enq) {
      contacts.push({
        id: `con-${contacts.length + 1}`,
        accountId: a.id,
        name: `${enq.firstName} ${enq.lastName}`,
        title: "Manager, Operations Planning",
        email: enq.email,
        phone: enq.phone,
        role: "Champion",
      });
    }
    for (let k = enq ? 1 : 0; k < 3; k++) {
      if (k === 2 && n % 3 === 0) continue;
      const first = FIRST[(n * 7 + k * 3) % FIRST.length];
      const last = LAST[(n * 5 + k * 11) % LAST.length];
      const [title, role] = TITLES[k === 0 ? 0 : k === 1 ? (enq ? 0 : 1) : 2 + (n % 2)];
      contacts.push({
        id: `con-${contacts.length + 1}`,
        accountId: a.id,
        name: `${first} ${last}`,
        title,
        email: `${first[0].toLowerCase()}.${last.toLowerCase()}@${domain}`,
        phone: `(${300 + ((n * 37) % 600)}) 555-01${String((n * 13 + k) % 100).padStart(2, "0")}`,
        role,
      });
    }
    n++;
  }
  const primary = (accountId: string) =>
    contacts.find((c) => c.accountId === accountId && c.role === "Champion") ?? contacts.find((c) => c.accountId === accountId)!;

  const deals: Deal[] = DEALS.map((d, i) => {
    const a = byName.get(d.account)!;
    const enq = a.source === "Website enquiry" ? enquiries.find((e) => e.business === a.name) : undefined;
    return {
      id: `deal-${i + 1}`,
      accountId: a.id,
      contactId: primary(a.id).id,
      title: d.title ?? `FEST ${PACKAGES[d.pkg].label} Package`,
      stage: d.stage,
      package: d.pkg,
      value: PACKAGES[d.pkg].value,
      source: a.source,
      expectedClose: isoOffset(d.close, 12),
      createdAt: isoOffset(-d.age, 10),
      stageChangedAt: isoOffset(-d.inStage, 11),
      enquiryId: enq && enq.status !== "new" ? enq.id : undefined,
      lostReason: d.lost,
    };
  });

  // Timeline: how each deal got to where it is.
  const activities: SalesActivity[] = [];
  const add = (x: Omit<SalesActivity, "id">) => activities.push({ ...x, id: `act-${activities.length + 1}` });
  const reached = (stage: StageId, target: StageId) => STAGES.findIndex((s) => s.id === stage) >= STAGES.findIndex((s) => s.id === target) && stage !== "lost";
  const questionnaires: Questionnaire[] = [];
  const bookings: Booking[] = [];
  for (const d of deals) {
    const a = accounts.find((x) => x.id === d.accountId)!;
    const c = contacts.find((x) => x.id === d.contactId)!;
    const age = -Math.round((Date.parse(d.createdAt) - Date.now()) / 86_400_000);
    const at = (frac: number, h = 10) => isoOffset(-Math.max(0, Math.round(age * (1 - frac))), h, (frac * 97) % 60);
    add({ type: "note", accountId: a.id, dealId: d.id, contactId: c.id, title: d.enquiryId ? "Converted from a website enquiry" : `Lead added (${d.source})`, at: d.createdAt });
    if (reached(d.stage, "questionnaire-sent")) {
      add({ type: "email", accountId: a.id, dealId: d.id, contactId: c.id, title: `Email to ${c.name}`, subject: fillTemplate(TEMPLATES[0].subject, c, a), templateId: "tpl-questionnaire", status: reached(d.stage, "questionnaire-returned") ? "replied" : "opened", at: at(0.1, 9) });
      add({ type: "questionnaire", accountId: a.id, dealId: d.id, contactId: c.id, title: "ERA Assumptions Questionnaire sent", at: at(0.15, 11) });
      questionnaires.push({ id: `q-${questionnaires.length + 1}`, accountId: a.id, contactId: c.id, sentAt: at(0.15, 11), returnedAt: reached(d.stage, "questionnaire-returned") ? at(0.35, 15) : undefined });
    }
    if (reached(d.stage, "questionnaire-returned")) {
      add({ type: "questionnaire", accountId: a.id, dealId: d.id, contactId: c.id, title: "Questionnaire returned", body: "Base case and two contingency scenarios drafted; fuel survey inputs still open.", at: at(0.35, 15) });
    }
    if (reached(d.stage, "consultation")) {
      add({ type: "meeting", accountId: a.id, dealId: d.id, contactId: c.id, title: "30-minute technical consultation", body: "Walked through their Near-Term ERA workflow and where fuel inventory comes in.", at: at(0.5, 14) });
      bookings.push({ id: `b-${bookings.length + 1}`, accountId: a.id, contactId: c.id, kind: "Consultation", at: at(0.5, 14), status: "held" });
    }
    if (reached(d.stage, "demo")) {
      add({ type: "meeting", accountId: a.id, dealId: d.id, contactId: c.id, title: "FEST demo", body: "Showed hourly dispatch, fuel tracking with deliveries and the Energy Emergency report.", at: at(0.7, 13) });
      bookings.push({ id: `b-${bookings.length + 1}`, accountId: a.id, contactId: c.id, kind: "FEST demo", at: at(0.7, 13), status: "held" });
      add({ type: "email", accountId: a.id, dealId: d.id, contactId: c.id, title: `Email to ${c.name}`, subject: fillTemplate(TEMPLATES[4].subject, c, a), templateId: "tpl-post-demo", status: "opened", at: at(0.72, 16) });
    }
    if (reached(d.stage, "proposal")) {
      add({ type: "email", accountId: a.id, dealId: d.id, contactId: c.id, title: `Email to ${c.name}`, subject: fillTemplate(TEMPLATES[5].subject, c, a), templateId: "tpl-proposal", status: "replied", at: at(0.85, 10) });
      add({ type: "call", accountId: a.id, dealId: d.id, contactId: c.id, title: `Call with ${c.name}`, body: "Discussed package scope and procurement timeline.", at: at(0.9, 15) });
    }
    if (d.stage === "won" || d.stage === "onboarding") {
      add({ type: "stage", accountId: a.id, dealId: d.id, title: "Deal won", body: `${PACKAGES[d.package].name} signed.`, at: d.stageChangedAt });
    }
    if (d.stage === "onboarding") {
      add({ type: "meeting", accountId: a.id, dealId: d.id, contactId: c.id, title: "Onboarding kickoff", body: "Agreed retainer focus: automating fuel survey imports and load/temperature shapes.", at: isoOffset(-10, 14) });
    }
    if (d.stage === "lost") {
      add({ type: "stage", accountId: a.id, dealId: d.id, title: "Deal lost", body: d.lostReason, at: d.stageChangedAt });
    }
  }
  // A few touches on accounts without deals yet.
  for (const a of accounts.filter((x) => !deals.some((d) => d.accountId === x.id))) {
    const c = primary(a.id);
    add({ type: "note", accountId: a.id, contactId: c.id, title: `Account added (${a.source})`, at: a.createdAt });
  }

  // Upcoming bookings.
  const upcoming: [string, Booking["kind"], number, number][] = [
    ["Ironwood Energy Partners", "FEST demo", 2, 14],
    ["Cascade Valley Municipal Utilities", "Consultation", 3, 10],
    ["Coastal Plains Power", "FEST demo", 6, 13],
    ["Redwood Grid Operations", "Consultation", 8, 11],
  ];
  for (const [name, kind, days, hour] of upcoming) {
    const a = byName.get(name)!;
    bookings.push({ id: `b-${bookings.length + 1}`, accountId: a.id, contactId: primary(a.id).id, kind, at: isoOffset(days, hour), status: "scheduled" });
  }
  bookings.push({ id: `b-${bookings.length + 1}`, accountId: byName.get("Bayside Municipal Power")!.id, contactId: primary(byName.get("Bayside Municipal Power")!.id).id, kind: "Consultation", at: isoOffset(-5, 15), status: "no-show" });

  const dealOf = (name: string) => deals.find((d) => d.accountId === byName.get(name)!.id);
  const accOf = (name: string) => byName.get(name)!.id;
  const tasks: Task[] = [
    { id: "t-1", title: "Send package options to Northfield", due: isoOffset(-2, 17), done: false, priority: "high", accountId: accOf("Northfield Transmission Co."), dealId: dealOf("Northfield Transmission Co.")?.id },
    { id: "t-2", title: "Follow up: Bayside missed their consultation", due: isoOffset(-1, 10), done: false, priority: "normal", accountId: accOf("Bayside Municipal Power") },
    { id: "t-3", title: "Prepare FEST demo for Ironwood (gas + wind fleet)", due: isoOffset(0, 16), done: false, priority: "high", accountId: accOf("Ironwood Energy Partners"), dealId: dealOf("Ironwood Energy Partners")?.id },
    { id: "t-4", title: "Review Cascade Valley's questionnaire answers", due: isoOffset(0, 12), done: false, priority: "normal", accountId: accOf("Cascade Valley Municipal Utilities"), dealId: dealOf("Cascade Valley Municipal Utilities")?.id },
    { id: "t-5", title: "Call Great Lakes procurement about contract terms", due: isoOffset(1, 11), done: false, priority: "high", accountId: accOf("Great Lakes Interchange Authority"), dealId: dealOf("Great Lakes Interchange Authority")?.id },
    { id: "t-6", title: "Send training outline to Mesa Verde", due: isoOffset(2, 10), done: false, priority: "normal", accountId: accOf("Mesa Verde Energy Cooperative"), dealId: dealOf("Mesa Verde Energy Cooperative")?.id },
    { id: "t-7", title: "Research Sierra Basin's fuel mix before outreach", due: isoOffset(3, 9), done: false, priority: "normal", accountId: accOf("Sierra Basin Power Pool") },
    { id: "t-8", title: "Schedule Summit Valley retainer check-in", due: isoOffset(5, 14), done: false, priority: "normal", accountId: accOf("Summit Valley Electric"), dealId: dealOf("Summit Valley Electric")?.id },
    { id: "t-9", title: "Kickoff call with Appalachian Ridge", due: isoOffset(-3, 13), done: true, priority: "high", accountId: accOf("Appalachian Ridge Electric"), dealId: dealOf("Appalachian Ridge Electric")?.id },
    { id: "t-10", title: "Send questionnaire to Tri-County", due: isoOffset(-4, 10), done: true, priority: "normal", accountId: accOf("Tri-County Energy Services"), dealId: dealOf("Tri-County Energy Services")?.id },
  ];

  // Who's in a sequence right now.
  const enrollments: Enrollment[] = [];
  const enroll = (sequenceId: string, name: string, step: number, status: Enrollment["status"], ago: number) =>
    enrollments.push({ id: `en-${enrollments.length + 1}`, sequenceId, contactId: primary(accOf(name)).id, step, status, startedAt: isoOffset(-ago, 9) });
  enroll("seq-deadline", "Silver Lake Utilities", 1, "active", 6);
  enroll("seq-deadline", "Sierra Basin Power Pool", 1, "active", 9);
  enroll("seq-deadline", "Delta Plains Cooperative", 1, "active", 4);
  enroll("seq-deadline", "Bayside Municipal Power", 3, "replied", 20);
  enroll("seq-deadline", "Ironwood Energy Partners", 3, "finished", 40);
  enroll("seq-questionnaire", "Tri-County Energy Services", 1, "active", 4);
  enroll("seq-questionnaire", "Bayside Municipal Power", 2, "active", 12);
  enroll("seq-questionnaire", "Cascade Valley Municipal Utilities", 2, "replied", 20);
  enroll("seq-questionnaire", "Redwood Grid Operations", 4, "finished", 50);
  enroll("seq-questionnaire", "High Plains Balancing Area", 0, "paused", 1);
  enroll("seq-post-demo", "Granite State Grid Partners", 1, "active", 6);
  enroll("seq-post-demo", "Coastal Plains Power", 1, "active", 4);

  // Sent sequence emails for the outreach log.
  enrollments.forEach((e, ei) => {
    const seq = SEQUENCES.find((s) => s.id === e.sequenceId)!;
    const c = contacts.find((x) => x.id === e.contactId)!;
    const a = accounts.find((x) => x.id === c.accountId)!;
    seq.steps.slice(0, e.step).forEach((st, k) => {
      if (st.kind !== "email") return;
      const tpl = TEMPLATES.find((t) => t.id === st.templateId)!;
      const ago = Math.max(0, Math.round((Date.now() - Date.parse(e.startedAt)) / 86_400_000) - st.day);
      const already = activities.some((x) => x.contactId === c.id && x.templateId === tpl.id);
      if (already) return;
      add({
        type: "email",
        accountId: a.id,
        contactId: c.id,
        title: `Email to ${c.name}`,
        subject: fillTemplate(tpl.subject, c, a),
        templateId: tpl.id,
        status: e.status === "replied" && k === e.step - 1 ? "replied" : (k + ei) % 3 === 0 ? "opened" : "sent",
        at: isoOffset(-ago, 9, 30),
      });
    });
  });
  activities.sort((x, y) => y.at.localeCompare(x.at));

  const campaigns: Campaign[] = [
    { id: "cmp-1", name: "April 2027 deadline countdown", channel: "Email", startedAt: isoOffset(-45), reached: 64, clicks: 23, enquiries: 6, deals: 3 },
    { id: "cmp-2", name: "Regional reliability conference", channel: "Conference", startedAt: isoOffset(-70), reached: 38, clicks: 0, enquiries: 4, deals: 3 },
    { id: "cmp-3", name: "LinkedIn: fuel security in Near-Term ERAs", channel: "LinkedIn", startedAt: isoOffset(-35), reached: 2140, clicks: 96, enquiries: 5, deals: 2 },
    { id: "cmp-4", name: "Free ERA Assumptions Questionnaire", channel: "Website", startedAt: isoOffset(-90), reached: 1280, clicks: 140, enquiries: 18, deals: 7 },
  ];

  return { accounts, contacts, deals, activities, tasks, templates: TEMPLATES, sequences: SEQUENCES, enrollments, bookings, questionnaires, campaigns };
}

/* ---- selectors ------------------------------------------------------------ */

export const openDeals = (s: SalesData) => s.deals.filter((d) => OPEN_STAGES.includes(d.stage));
export const wonDeals = (s: SalesData) => s.deals.filter((d) => WON_STAGES.includes(d.stage));
export const sum = (deals: Deal[]) => deals.reduce((t, d) => t + d.value, 0);
export const weighted = (deals: Deal[]) => deals.reduce((t, d) => t + d.value * STAGE_PROBABILITY[d.stage], 0);

/** FEST is the strongest fit where fuel is stored on site (oil, coal, dual fuel). */
export const festFit = (a: Account) => (a.inventoried ? (a.fuels.includes("Dual fuel") || a.fuels.includes("Oil") ? "Strong" : "Good") : "Moderate");

export const INTEREST_LABELS = CONTACT.form.interests;
