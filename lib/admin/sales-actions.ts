"use client";

/** Changes to the sales records. Each one also writes to the account's timeline. */
/** What converting needs from a website enquiry in the inbox. */
export type ConvertibleEnquiry = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  business: string;
  /** Indexes into CONTACT.form.interests. */
  interests: number[];
  message: string;
};
import {
  PACKAGES,
  fillTemplate,
  packageForInterests,
  stageLabel,
  type Account,
  type ActivityType,
  type Campaign,
  type Contact,
  type Deal,
  type PackageId,
  type SalesActivity,
  type SalesData,
  type Sequence,
  type StageId,
  type Task,
  type Template,
} from "./sales";
import { updateSales } from "./store";
import { isoOffset, uid } from "./utils";

const now = () => new Date().toISOString();

function withActivity(s: SalesData, a: Omit<SalesActivity, "id" | "at"> & { at?: string }): SalesData {
  return { ...s, activities: [{ ...a, id: uid("act"), at: a.at ?? now() }, ...s.activities] };
}

/* ---- deals ---------------------------------------------------------------- */

export function moveDeal(id: string, stage: StageId, lostReason?: string) {
  updateSales((s) => {
    const deal = s.deals.find((d) => d.id === id);
    if (!deal || deal.stage === stage) return s;
    const next = { ...s, deals: s.deals.map((d) => (d.id === id ? { ...d, stage, stageChangedAt: now(), lostReason: stage === "lost" ? lostReason : undefined } : d)) };
    const title = stage === "won" ? "Deal won" : stage === "lost" ? "Deal lost" : `Moved to ${stageLabel(stage)}`;
    return withActivity(next, { type: "stage", accountId: deal.accountId, dealId: id, title, body: stage === "lost" ? lostReason : undefined });
  });
}

export function updateDeal(id: string, patch: Partial<Pick<Deal, "package" | "value" | "expectedClose" | "title" | "contactId" | "source">>) {
  updateSales((s) => ({ ...s, deals: s.deals.map((d) => (d.id === id ? { ...d, ...patch } : d)) }));
}

export function createDeal(input: { accountId: string; contactId: string; package: PackageId; value?: number; stage?: StageId; source: Deal["source"]; title?: string; enquiryId?: string }) {
  const id = uid("deal");
  updateSales((s) => {
    const deal: Deal = {
      id,
      accountId: input.accountId,
      contactId: input.contactId,
      title: input.title || `FEST ${PACKAGES[input.package].label} Package`,
      stage: input.stage ?? "new",
      package: input.package,
      value: input.value ?? PACKAGES[input.package].value,
      source: input.source,
      expectedClose: isoOffset(90, 12),
      createdAt: now(),
      stageChangedAt: now(),
      enquiryId: input.enquiryId,
    };
    return withActivity({ ...s, deals: [deal, ...s.deals] }, {
      type: "note",
      accountId: deal.accountId,
      dealId: id,
      contactId: deal.contactId,
      title: input.enquiryId ? "Converted from a website enquiry" : "Deal created",
    });
  });
  return id;
}

/** Website enquiry → account (matched by name), contact (by email) and a new deal. */
export function convertEnquiry(e: ConvertibleEnquiry, s: SalesData) {
  const business = e.business || `${e.firstName} ${e.lastName}`;
  let account = s.accounts.find((a) => a.name.toLowerCase() === business.toLowerCase());
  let contact = s.contacts.find((c) => c.email.toLowerCase() === e.email.toLowerCase());
  const newAccount: Account | undefined = account
    ? undefined
    : {
        id: uid("acc"),
        name: business,
        region: "WECC",
        peakMw: 0,
        fuels: [],
        inventoried: false,
        readiness: "not-started",
        source: "Website enquiry",
        website: "",
        notes: "",
        createdAt: now(),
      };
  account ??= newAccount!;
  const newContact: Contact | undefined = contact
    ? undefined
    : { id: uid("con"), accountId: account.id, name: `${e.firstName} ${e.lastName}`, title: "", email: e.email, phone: e.phone, role: "Champion" };
  contact ??= newContact!;
  updateSales((x) => ({
    ...x,
    accounts: newAccount ? [newAccount, ...x.accounts] : x.accounts,
    contacts: newContact ? [newContact, ...x.contacts] : x.contacts,
  }));
  const dealId = createDeal({
    accountId: account.id,
    contactId: contact.id,
    package: packageForInterests(e.interests),
    source: "Website enquiry",
    enquiryId: e.id,
  });
  if (e.message) logActivity({ type: "note", accountId: account.id, dealId, contactId: contact.id, title: "Enquiry message", body: e.message });
  return dealId;
}

/* ---- accounts & contacts ---------------------------------------------------- */

export function updateAccount(id: string, patch: Partial<Account>) {
  updateSales((s) => ({ ...s, accounts: s.accounts.map((a) => (a.id === id ? { ...a, ...patch } : a)) }));
}

export function createAccount(input: Pick<Account, "name" | "region" | "source"> & Partial<Account>) {
  const id = uid("acc");
  updateSales((s) =>
    withActivity(
      {
        ...s,
        accounts: [
          { peakMw: 0, fuels: [], inventoried: false, readiness: "not-started", website: "", notes: "", createdAt: now(), ...input, id },
          ...s.accounts,
        ],
      },
      { type: "note", accountId: id, title: `Account added (${input.source})` },
    ),
  );
  return id;
}

export function createContact(input: Omit<Contact, "id">) {
  const id = uid("con");
  updateSales((s) => ({ ...s, contacts: [...s.contacts, { ...input, id }] }));
  return id;
}

/* ---- activity, tasks, email ---------------------------------------------------- */

export function logActivity(a: { type: ActivityType; accountId: string; dealId?: string; contactId?: string; title: string; body?: string }) {
  updateSales((s) => withActivity(s, a));
}

export function createTask(t: Omit<Task, "id" | "done">) {
  updateSales((s) => ({ ...s, tasks: [{ ...t, id: uid("task"), done: false }, ...s.tasks] }));
}

export function toggleTask(id: string) {
  updateSales((s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)) }));
}

export function deleteTask(id: string) {
  updateSales((s) => ({ ...s, tasks: s.tasks.filter((t) => t.id !== id) }));
}

export function sendEmail(input: { contact: Contact; account: Account; subject: string; body: string; templateId?: string; dealId?: string }) {
  updateSales((s) =>
    withActivity(s, {
      type: "email",
      accountId: input.account.id,
      contactId: input.contact.id,
      dealId: input.dealId,
      title: `Email to ${input.contact.name}`,
      subject: input.subject,
      body: input.body,
      templateId: input.templateId,
      status: "sent",
    }),
  );
}

export function sendQuestionnaire(contact: Contact, account: Account, dealId?: string) {
  updateSales((s) =>
    withActivity(
      { ...s, questionnaires: [{ id: uid("q"), accountId: account.id, contactId: contact.id, sentAt: now() }, ...s.questionnaires] },
      { type: "questionnaire", accountId: account.id, contactId: contact.id, dealId, title: "ERA Assumptions Questionnaire sent" },
    ),
  );
}

export function markQuestionnaireReturned(id: string) {
  updateSales((s) => {
    const q = s.questionnaires.find((x) => x.id === id);
    if (!q) return s;
    return withActivity(
      { ...s, questionnaires: s.questionnaires.map((x) => (x.id === id ? { ...x, returnedAt: now() } : x)) },
      { type: "questionnaire", accountId: q.accountId, contactId: q.contactId, title: "Questionnaire returned" },
    );
  });
}

/* ---- bookings -------------------------------------------------------------- */

export function createBooking(input: { accountId: string; contactId: string; kind: "Consultation" | "FEST demo"; at: string }) {
  updateSales((s) =>
    withActivity(
      { ...s, bookings: [...s.bookings, { ...input, id: uid("b"), status: "scheduled" }] },
      { type: "booking", accountId: input.accountId, contactId: input.contactId, title: `${input.kind} booked`, body: new Date(input.at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }) },
    ),
  );
}

export function setBookingStatus(id: string, status: "scheduled" | "held" | "no-show") {
  updateSales((s) => ({ ...s, bookings: s.bookings.map((b) => (b.id === id ? { ...b, status } : b)) }));
}

/* ---- templates & sequences ------------------------------------------------------ */

export function saveTemplate(t: Template) {
  updateSales((s) => ({ ...s, templates: s.templates.some((x) => x.id === t.id) ? s.templates.map((x) => (x.id === t.id ? t : x)) : [...s.templates, t] }));
}

export function toggleSequence(id: string) {
  updateSales((s) => ({ ...s, sequences: s.sequences.map((q) => (q.id === id ? { ...q, active: !q.active } : q)) }));
}

/** Enrol contacts in a sequence: its first email goes out now. */
export function enroll(seq: Sequence, contactIds: string[]) {
  updateSales((s) => {
    let next = s;
    for (const contactId of contactIds) {
      if (next.enrollments.some((e) => e.sequenceId === seq.id && e.contactId === contactId && e.status === "active")) continue;
      const contact = next.contacts.find((c) => c.id === contactId)!;
      const account = next.accounts.find((a) => a.id === contact.accountId)!;
      const first = seq.steps[0];
      const tpl = next.templates.find((t) => t.id === first?.templateId);
      next = { ...next, enrollments: [...next.enrollments, { id: uid("en"), sequenceId: seq.id, contactId, step: 1, status: "active", startedAt: now() }] };
      if (first?.kind === "email" && tpl) {
        next = withActivity(next, {
          type: "email",
          accountId: account.id,
          contactId,
          title: `Email to ${contact.name}`,
          subject: fillTemplate(tpl.subject, contact, account),
          body: fillTemplate(tpl.body, contact, account),
          templateId: tpl.id,
          status: "sent",
        });
      }
    }
    return next;
  });
}

export function setEnrollmentStatus(id: string, status: "active" | "paused" | "finished") {
  updateSales((s) => ({ ...s, enrollments: s.enrollments.map((e) => (e.id === id ? { ...e, status } : e)) }));
}

/* ---- campaigns ------------------------------------------------------------------- */

/** Adds a campaign, or updates it when the id already exists. */
export function saveCampaign(c: Omit<Campaign, "id"> & { id?: string }) {
  const campaign: Campaign = { ...c, id: c.id ?? uid("cmp") };
  updateSales((s) => ({
    ...s,
    campaigns: s.campaigns.some((x) => x.id === campaign.id) ? s.campaigns.map((x) => (x.id === campaign.id ? campaign : x)) : [campaign, ...s.campaigns],
  }));
}

export function deleteCampaign(id: string) {
  updateSales((s) => ({ ...s, campaigns: s.campaigns.filter((c) => c.id !== id) }));
}
