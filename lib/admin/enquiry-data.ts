import "server-only";
import { serverClient } from "@/lib/supabase/server";
import { ENQUIRY_COLUMNS, toEnquiry, type EnquiryRecord, type EnquiryRow } from "@/lib/enquiries/types";
import { requireAdmin } from "./auth";

/** Every enquiry, newest first (Platinum only; RLS enforces the same). */
export async function listEnquiries(): Promise<EnquiryRecord[]> {
  await requireAdmin("enquiries");
  const supabase = await serverClient();
  const { data, error } = await supabase.from("enquiries").select(ENQUIRY_COLUMNS).order("created_at", { ascending: false }).limit(5000);
  if (error) throw new Error(`Couldn't load enquiries: ${error.message}`);
  return (data as EnquiryRow[]).map(toEnquiry);
}

/** For the shell (bell, sidebar badge, search): the most recent enquiries and how many are new. */
export async function enquirySummary(): Promise<{ newCount: number; recent: EnquiryRecord[] }> {
  const supabase = await serverClient();
  const [recent, count] = await Promise.all([
    supabase.from("enquiries").select(ENQUIRY_COLUMNS).order("created_at", { ascending: false }).limit(50),
    supabase.from("enquiries").select("id", { count: "exact", head: true }).eq("status", "new"),
  ]);
  return {
    newCount: count.count ?? 0,
    recent: ((recent.data ?? []) as EnquiryRow[]).map(toEnquiry),
  };
}
