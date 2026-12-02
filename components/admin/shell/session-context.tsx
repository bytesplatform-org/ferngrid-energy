"use client";
import { createContext, use } from "react";
import type { Plan } from "@/lib/admin/plans";
import type { EnquiryRecord } from "@/lib/enquiries/types";
import { defaultContent } from "@/lib/admin/site-content";
import type { SiteState } from "@/lib/admin/site-state";
import type { SalesData } from "@/lib/admin/sales";

/** What the server knows about the signed-in admin, loaded once per navigation by the admin layout. */
export type AdminSession = {
  email: string;
  plan: Plan;
  /** Enquiries with status "new" (0 when the plan can't open the inbox). */
  newCount: number;
  /** The latest enquiries, for the bell and the global search. */
  recent: EnquiryRecord[];
  /** Page copy, block styles, edit history and plan usage (from Supabase). */
  site: SiteState;
  /** The sales CRM's records (empty when the plan can't open Sales). */
  sales: SalesData;
};

const SessionContext = createContext<AdminSession | null>(null);

export function AdminSessionProvider({ value, children }: { value: AdminSession; children: React.ReactNode }) {
  return <SessionContext value={value}>{children}</SessionContext>;
}

export function useAdminSession(): AdminSession | null {
  return use(SessionContext);
}

let empty: SiteState | null = null;

/** The saved page copy and its history (built-in copy outside the admin layout). */
export function useSiteState(): SiteState {
  const session = use(SessionContext);
  if (session) return session.site;
  empty ??= { content: defaultContent(), styles: {}, savedAt: {}, activity: [], usage: { pagesToday: [], imagesThisWeek: 0 } };
  return empty;
}
