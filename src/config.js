// SwishFish: The Plane Game — Supabase Leaderboard Configuration
// Paste your public Supabase Project URL and Publishable/Anon Key below once created.
// (Both values are designed to be public in browser apps; database security is enforced via RLS + RPC.)

export const SUPABASE_CONFIG = {
  url: '',      // e.g. 'https://abcdefghijklmnop.supabase.co'
  anonKey: '',  // e.g. 'sb_publishable_...' or 'eyJhbGciOi...'
};

export function isLeaderboardConfigured() {
  return Boolean(SUPABASE_CONFIG.url && SUPABASE_CONFIG.anonKey);
}
