import { createClient as createSupabaseClient } from '@supabase/supabase-js';

/**
 * Supabase client for public data that doesn't depend on who is viewing
 * (no cookies, no session). Lets pages like the homepage be cached and served
 * instantly instead of rendering on every visit. Row-level security applies
 * the public rules, so hidden or inactive listings are excluded.
 */
export function createPublicClient() {
  return createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
