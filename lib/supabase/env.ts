/**
 * Supabase settings from the environment (.env.local locally, Vercel project
 * settings in production). The URL and publishable (anon) key are public; the
 * service role key is read only in lib/supabase/service.ts, on the server.
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** False when the project hasn't been connected yet: public pages fall back to the copy in code. */
export const isSupabaseConfigured = () => Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);

export const MEDIA_BUCKET = "media";
