import { CONTACT } from "@/lib/content";

export const ENQUIRY_STATUSES = ["new", "contacted", "closed"] as const;
export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];
export const isEnquiryStatus = (v: unknown): v is EnquiryStatus => ENQUIRY_STATUSES.includes(v as EnquiryStatus);

export const STATUS_LABEL: Record<EnquiryStatus, string> = { new: "New", contacted: "Contacted", closed: "Closed" };

/** A contact-form enquiry as the admin panel sees it (the `enquiries` table). */
export type EnquiryRecord = {
  id: string;
  createdAt: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  company: string | null;
  /** The interest options as the visitor saw them (CONTACT.form.interests). */
  interests: string[];
  message: string | null;
  sourcePage: string | null;
  status: EnquiryStatus;
  notes: string | null;
  emailSent: boolean;
  /** When to follow up, set in the admin inbox (null: no date). */
  followUpAt: string | null;
};

export type EnquiryRow = {
  id: string;
  created_at: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  company: string | null;
  interests: string[];
  message: string | null;
  source_page: string | null;
  status: string;
  notes: string | null;
  email_sent: boolean;
  follow_up_at: string | null;
};

export const ENQUIRY_COLUMNS = "id, created_at, first_name, last_name, email, phone, company, interests, message, source_page, status, notes, email_sent, follow_up_at";

export function toEnquiry(r: EnquiryRow): EnquiryRecord {
  return {
    id: r.id,
    createdAt: r.created_at,
    firstName: r.first_name,
    lastName: r.last_name,
    email: r.email,
    phone: r.phone,
    company: r.company,
    interests: r.interests ?? [],
    message: r.message,
    sourcePage: r.source_page,
    status: isEnquiryStatus(r.status) ? r.status : "new",
    notes: r.notes,
    emailSent: r.email_sent,
    followUpAt: r.follow_up_at ? new Date(r.follow_up_at).toISOString() : null,
  };
}

export const INTEREST_OPTIONS: readonly string[] = CONTACT.form.interests;

/** Short labels for badges, in the same order as CONTACT.form.interests. */
const SHORT = ["ERA Questionnaire", "FEST License", "Assumptions Help", "FernGrid-run ERAs", "FEST Training", "Power Systems Training", "Steady State Studies", "Other"];

export function interestShort(label: string): string {
  const i = INTEREST_OPTIONS.indexOf(label);
  return i >= 0 && SHORT[i] ? SHORT[i] : label;
}

export const fullName = (e: Pick<EnquiryRecord, "firstName" | "lastName">) => `${e.firstName} ${e.lastName}`.trim();
