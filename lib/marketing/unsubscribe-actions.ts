"use server";

import { serviceClient } from "@/lib/supabase/service";
import { emailFromToken } from "./server";

/** Records an unsubscribe from the link in a bulk email. The signed token is the only proof needed. */
export async function unsubscribe(token: string): Promise<{ ok: boolean }> {
  const email = emailFromToken(token);
  if (!email) return { ok: false };
  return { ok: await addUnsubscribe(email, "Unsubscribe link") };
}

async function addUnsubscribe(email: string, reason: string) {
  try {
    const { error } = await serviceClient().from("email_unsubscribes").upsert({ email, reason }, { onConflict: "email", ignoreDuplicates: true });
    if (error) throw new Error(error.message);
    return true;
  } catch (err) {
    console.error("[unsubscribe]", err);
    return false;
  }
}
