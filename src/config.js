// SwishFish: The Plane Game — Supabase Leaderboard Configuration
// Both values are public browser keys; writes are validated & rate-limited via Postgres RLS + RPC.

export const SUPABASE_CONFIG = {
  url: 'https://kwnoveidckgcykfugmrn.supabase.co',
  anonKey:
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt3bm92ZWlkY2tnY3lrZnVnbXJuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5MzA0OTQsImV4cCI6MjExMjUwNjQ5NH0.mDTNss7YwWJlK1Ti9-H5_3v6HoHwohpzRJqMpZTiBCI',
};

export function isLeaderboardConfigured() {
  return Boolean(SUPABASE_CONFIG.url && SUPABASE_CONFIG.anonKey);
}
