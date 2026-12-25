import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** True when the project's Supabase URL and anon key are set. The calculator works without them; saving does not. */
export const hasSupabase = Boolean(URL_ && KEY);

let browser: SupabaseClient | null = null;
/** Browser client (anon key only; the service-role key is never used in this app). */
export function getSupabase(): SupabaseClient | null {
  if (!hasSupabase) return null;
  return (browser ??= createClient(URL_!, KEY!));
}

/** Server-side anon client, no session: it sees only what row-level security shows to a signed-out visitor. */
export function anonClient(): SupabaseClient | null {
  if (!hasSupabase) return null;
  return createClient(URL_!, KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
}
