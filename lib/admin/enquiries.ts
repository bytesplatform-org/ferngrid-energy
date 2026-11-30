/**
 * Sample enquiries for the demo inbox. They use exactly the fields of the
 * website's contact form (see CONTACT.form in lib/content.ts). All people and
 * organisations are fictional; emails use the reserved `.example` domain.
 */
import { CONTACT } from "@/lib/content";
import { isoDaysAgo } from "./utils";

export const INTERESTS = CONTACT.form.interests;

/** Short labels for badges and charts, in the same order as INTERESTS. */
export const INTEREST_SHORT = [
  "ERA Questionnaire",
  "FEST License",
  "Assumptions Help",
  "FernGrid-run ERAs",
  "FEST Training",
  "Power Systems Training",
  "Steady State Studies",
  "Other",
] as const;

export type EnquiryStatus = "new" | "read" | "replied";

export type Enquiry = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  business: string;
  /** Indexes into INTERESTS. */
  interests: number[];
  message: string;
  receivedAt: string;
  status: EnquiryStatus;
};

type Seed = Omit<Enquiry, "id" | "receivedAt"> & { days: number; hour: number; minute: number };

const FEATURED: Seed[] = [
  {
    firstName: "Dana", lastName: "Whitaker", email: "d.whitaker@ridgeline-electric.example", phone: "(406) 555-0148",
    business: "Ridgeline Electric Cooperative", interests: [0, 2], status: "new", days: 0, hour: 9, minute: 12,
    message: "We're a small BA starting to scope our Near-Term ERA process for April 2027. The assumptions questionnaire sounds like exactly where we need to start — could you send it over? Happy to set up a call afterwards.",
  },
  {
    firstName: "Marcus", lastName: "Okafor", email: "mokafor@lakeshore-power.example", phone: "(312) 555-0193",
    business: "Lakeshore Power Authority", interests: [1, 4], status: "new", days: 0, hour: 7, minute: 40,
    message: "Interested in a one-year FEST license for our operations planning group, plus training for three engineers. What does onboarding look like and how long until we can run a first study?",
  },
  {
    firstName: "Priya", lastName: "Raman", email: "priya.raman@highplains-ba.example", phone: "(785) 555-0122",
    business: "High Plains Balancing Area", interests: [3], status: "new", days: 1, hour: 16, minute: 5,
    message: "We don't have an in-house SME with time to own this. Can FernGrid run our BAL-007-1 Near-Term ERAs end to end? Please share what the Premium Package covers.",
  },
  {
    firstName: "Tom", lastName: "Brennan", email: "tbrennan@cascade-muni.example", phone: "(503) 555-0176",
    business: "Cascade Valley Municipal Utilities", interests: [2, 1], status: "read", days: 2, hour: 11, minute: 30,
    message: "Our fuel survey data is in decent shape but we're unsure how to frame the contingency scenarios. Looking for help with the initial assumptions, then likely a license.",
  },
  {
    firstName: "Elena", lastName: "Vasquez", email: "evasquez@mesaverde-energy.example", phone: "(505) 555-0161",
    business: "Mesa Verde Energy Cooperative", interests: [5], status: "replied", days: 3, hour: 14, minute: 20,
    message: "Could you put together a general power systems training for our new operations hires? About eight people, ideally on-site.",
  },
  {
    firstName: "James", lastName: "Holloway", email: "jholloway@tricounty-energy.example", phone: "(615) 555-0110",
    business: "Tri-County Energy Services", interests: [0], status: "replied", days: 4, hour: 10, minute: 2,
    message: "Requesting the free Near-Term ERA Assumptions Questionnaire. Thanks!",
  },
  {
    firstName: "Sofia", lastName: "Lindqvist", email: "s.lindqvist@granitestate-grid.example", phone: "(603) 555-0139",
    business: "Granite State Grid Partners", interests: [1, 2, 4], status: "read", days: 6, hour: 13, minute: 45,
    message: "We're comparing options for BAL-007-1 compliance. Our current resource adequacy tool doesn't track oil inventory over time, which is a gap for us. Would like a demo of FEST and pricing for the Standard Package.",
  },
  {
    firstName: "Rahul", lastName: "Mehta", email: "rmehta@pinewood-ppd.example", phone: "(402) 555-0187",
    business: "Pinewood Public Power District", interests: [6], status: "replied", days: 8, hour: 9, minute: 55,
    message: "Separate from ERAs — do you take on steady state power flow studies? We have an interconnection study coming up in Q1.",
  },
  {
    firstName: "Grace", lastName: "Kim", email: "gkim@harborcity-lp.example", phone: "(207) 555-0154",
    business: "Harbor City Light & Power", interests: [4, 5], status: "read", days: 11, hour: 15, minute: 10,
    message: "Our team would benefit from FEST training and a refresher on power systems fundamentals. Do you have recorded demos we could review first?",
  },
  {
    firstName: "Daniel", lastName: "Ortiz", email: "dortiz@blueriver-gen.example", phone: "(970) 555-0105",
    business: "Blue River Generation", interests: [7], status: "replied", days: 14, hour: 12, minute: 0,
    message: "We're a generator owner, not a BA, but our BA is asking for fuel inventory data in a new format. Can you advise what they'll need for their Near-Term ERAs?",
  },
];

const FIRST = ["Alex", "Morgan", "Jordan", "Casey", "Taylor", "Riley", "Avery", "Quinn", "Jamie", "Drew", "Hannah", "Victor", "Nadia", "Owen", "Leah", "Samir"];
const LAST = ["Foster", "Nguyen", "Patel", "Reyes", "Carter", "Bishop", "Hughes", "Moreau", "Sato", "Keller", "Dunn", "Alvarez", "Price", "Ward", "Castillo", "Byrne"];
const ORGS = [
  ["Northfield Transmission Co.", "northfield-tx"],
  ["Summit Valley Electric", "summitvalley"],
  ["Prairie Wind Cooperative", "prairiewind"],
  ["Coastal Plains Power", "coastalplains"],
  ["Silver Lake Utilities", "silverlake-util"],
  ["Redwood Grid Operations", "redwood-grid"],
  ["Ironwood Energy Partners", "ironwood-energy"],
  ["Bayside Municipal Power", "bayside-power"],
] as const;
const MESSAGES = [
  "Please send more information about FEST and package pricing.",
  "We'd like to schedule the 30-minute technical consultation.",
  "Looking for support preparing for BAL-007-1 before the April 2027 deadline.",
  "",
  "Can you share the assumptions questionnaire?",
  "Interested in training for our planning engineers.",
];

/** Small deterministic PRNG so the sample inbox is the same on every load. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function generated(count: number): Seed[] {
  const r = rng(42);
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)];
  const out: Seed[] = [];
  for (let i = 0; i < count; i++) {
    const first = pick(FIRST);
    const last = pick(LAST);
    const [business, domain] = pick(ORGS);
    const a = Math.floor(r() * INTERESTS.length);
    const b = Math.floor(r() * INTERESTS.length);
    // Older enquiries get rarer the further back they are, so the trend rises.
    const days = 15 + Math.floor(Math.pow(r(), 0.7) * 160);
    out.push({
      firstName: first,
      lastName: last,
      email: `${first[0].toLowerCase()}${last.toLowerCase()}@${domain}.example`,
      phone: `(${200 + Math.floor(r() * 700)}) 555-01${String(Math.floor(r() * 100)).padStart(2, "0")}`,
      business,
      interests: a === b || r() < 0.5 ? [a] : [a, b],
      message: pick(MESSAGES),
      status: "replied",
      days,
      hour: 8 + Math.floor(r() * 9),
      minute: Math.floor(r() * 60),
    });
  }
  return out;
}

export function sampleEnquiries(): Enquiry[] {
  return [...FEATURED, ...generated(46)]
    .map(({ days, hour, minute, ...e }, i) => ({ ...e, id: `enq-${i + 1}`, receivedAt: isoDaysAgo(days, hour, minute) }))
    .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
}

export function fullName(e: Pick<Enquiry, "firstName" | "lastName">) {
  return `${e.firstName} ${e.lastName}`.trim();
}
