import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { serverClient } from "@/lib/supabase/server";
import type { SalesData } from "./sales";

/**
 * The sales CRM's tables (see supabase/migrations/*_sales_crm.sql). Each list in
 * SalesData is one table; a column is the snake_case of the field name. Only the
 * fields listed here are ever read or written.
 */
export type SalesKey = keyof SalesData;

type Spec = {
  table: string;
  fields: readonly string[];
  /** Timestamps, returned as ISO strings like the app creates them. */
  dates?: readonly string[];
  numbers?: readonly string[];
  /** Load order, matching where the app adds new items (front or back of the list). */
  order: { column: string; ascending: boolean };
};

const newestFirst = { column: "inserted_at", ascending: false };
const oldestFirst = { column: "inserted_at", ascending: true };

export const SALES_TABLES: Record<SalesKey, Spec> = {
  accounts: {
    table: "sales_accounts",
    fields: ["id", "name", "region", "peakMw", "fuels", "inventoried", "readiness", "source", "website", "notes", "createdAt"],
    dates: ["createdAt"],
    numbers: ["peakMw"],
    order: newestFirst,
  },
  contacts: { table: "sales_contacts", fields: ["id", "accountId", "name", "title", "email", "phone", "role"], order: oldestFirst },
  templates: { table: "sales_templates", fields: ["id", "name", "category", "subject", "body"], order: oldestFirst },
  sequences: { table: "sales_sequences", fields: ["id", "name", "description", "active", "steps"], order: oldestFirst },
  deals: {
    table: "sales_deals",
    fields: ["id", "accountId", "contactId", "title", "stage", "package", "value", "source", "expectedClose", "createdAt", "stageChangedAt", "enquiryId", "lostReason"],
    dates: ["expectedClose", "createdAt", "stageChangedAt"],
    numbers: ["value"],
    order: newestFirst,
  },
  activities: {
    table: "sales_activities",
    fields: ["id", "type", "accountId", "dealId", "contactId", "title", "body", "at", "subject", "templateId", "status"],
    dates: ["at"],
    order: { column: "at", ascending: false },
  },
  tasks: { table: "sales_tasks", fields: ["id", "title", "due", "done", "priority", "accountId", "dealId"], dates: ["due"], order: newestFirst },
  enrollments: {
    table: "sales_enrollments",
    fields: ["id", "sequenceId", "contactId", "step", "status", "startedAt"],
    dates: ["startedAt"],
    numbers: ["step"],
    order: oldestFirst,
  },
  bookings: { table: "sales_bookings", fields: ["id", "accountId", "contactId", "kind", "at", "status"], dates: ["at"], order: oldestFirst },
  questionnaires: {
    table: "sales_questionnaires",
    fields: ["id", "accountId", "contactId", "sentAt", "returnedAt"],
    dates: ["sentAt", "returnedAt"],
    order: newestFirst,
  },
  campaigns: {
    table: "sales_campaigns",
    fields: ["id", "name", "channel", "startedAt", "reached", "clicks", "enquiries", "deals"],
    dates: ["startedAt"],
    numbers: ["reached", "clicks", "enquiries", "deals"],
    order: newestFirst,
  },
};

/** Parents before children, so foreign keys hold when saving (and the reverse when deleting). */
export const SAVE_ORDER: SalesKey[] = ["accounts", "contacts", "templates", "sequences", "deals", "activities", "tasks", "enrollments", "bookings", "questionnaires", "campaigns"];

export const snake = (k: string) => k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

export const emptySales = (): SalesData => ({
  accounts: [],
  contacts: [],
  deals: [],
  activities: [],
  tasks: [],
  templates: [],
  sequences: [],
  enrollments: [],
  bookings: [],
  questionnaires: [],
  campaigns: [],
});

/** A database row → the app's record (nulls dropped, so optional fields stay undefined). */
function fromRow(spec: Spec, row: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const f of spec.fields) {
    const v = row[snake(f)];
    if (v === null || v === undefined) continue;
    if (spec.dates?.includes(f)) out[f] = new Date(v as string).toISOString();
    else if (spec.numbers?.includes(f)) out[f] = Number(v);
    else out[f] = v;
  }
  return out;
}

/** The app's record → a database row with every listed column (undefined → null, so a cleared field is cleared). */
export function toRow(spec: Spec, item: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const f of spec.fields) out[snake(f)] = item[f] ?? null;
  return out;
}

const PAGE = 1000;

async function loadTable(db: SupabaseClient, spec: Spec) {
  const rows: Record<string, unknown>[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from(spec.table)
      .select(spec.fields.map(snake).join(", "))
      .order(spec.order.column, { ascending: spec.order.ascending })
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw new Error(`Couldn't load ${spec.table}: ${error.message}`);
    const page = (data ?? []) as unknown as Record<string, unknown>[];
    rows.push(...page);
    if (page.length < PAGE) break;
  }
  return rows.map((r) => fromRow(spec, r));
}

/** Every sales record the signed-in admin can see (Row Level Security: Platinum only). */
export async function loadSales(db?: SupabaseClient): Promise<SalesData> {
  const client = db ?? ((await serverClient()) as unknown as SupabaseClient);
  const keys = Object.keys(SALES_TABLES) as SalesKey[];
  const lists = await Promise.all(keys.map((k) => loadTable(client, SALES_TABLES[k])));
  return Object.fromEntries(keys.map((k, i) => [k, lists[i]])) as unknown as SalesData;
}
