-- SwishFish: The Plane Game — Cloud Profile & Wallet Save Table
-- Run this once in your Supabase Dashboard -> SQL Editor.
-- Tip: For instant 1-tap signup without waiting for a confirmation email,
-- turn OFF "Confirm email" in Supabase -> Authentication -> Providers -> Email.

create table if not exists public.swishfish_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  callsign text not null default '',
  tokens integer not null default 0,
  best_score integer not null default 0,
  best_clouds integer not null default 0,
  save_data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.swishfish_profiles enable row level security;

drop policy if exists "Users can read own swishfish profile" on public.swishfish_profiles;
create policy "Users can read own swishfish profile"
  on public.swishfish_profiles
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own swishfish profile" on public.swishfish_profiles;
create policy "Users can insert own swishfish profile"
  on public.swishfish_profiles
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own swishfish profile" on public.swishfish_profiles;
create policy "Users can update own swishfish profile"
  on public.swishfish_profiles
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
