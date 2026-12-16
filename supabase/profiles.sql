-- SwishFish: The Plane Game — Frictionless Cloud Save (Silent Auto-Save + Username & 4-Digit PIN)
-- Also preserves legacy Email/Password swishfish_profiles table for backward compatibility.

create extension if not exists pgcrypto with schema extensions;

-- 1. Legacy Email/Password Cloud Profiles (preserved)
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

-- 2. Frictionless Cloud Saves (Silent Auto-Save by device_secret + optional Username & 4-Digit PIN)
-- RLS enabled with NO direct client table policies: all access goes strictly through SECURITY DEFINER RPCs.
create table if not exists public.swishfish_saves (
  id uuid primary key default gen_random_uuid(),
  device_secret text not null unique,
  username text,
  username_key text unique,
  pin_hash text,
  tokens integer not null default 0,
  best_score integer not null default 0,
  best_clouds integer not null default 0,
  save_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_swishfish_saves_username_key on public.swishfish_saves (username_key);

alter table public.swishfish_saves enable row level security;

-- RPC 1: Silent Auto-Load on app launch via device_secret
create or replace function public.sf_auto_load(p_device_secret text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_row public.swishfish_saves%rowtype;
begin
  if p_device_secret is null or length(trim(p_device_secret)) < 16 then
    return jsonb_build_object('found', false);
  end if;

  select * into v_row
  from public.swishfish_saves
  where device_secret = trim(p_device_secret)
  limit 1;

  if not found then
    return jsonb_build_object('found', false);
  end if;

  return jsonb_build_object(
    'found', true,
    'username', coalesce(v_row.username, ''),
    'has_pin', (v_row.pin_hash is not null and length(v_row.pin_hash) > 0),
    'tokens', v_row.tokens,
    'best_score', v_row.best_score,
    'best_clouds', v_row.best_clouds,
    'save_data', v_row.save_data,
    'updated_at', v_row.updated_at
  );
end;
$$;

-- RPC 2: Silent Auto-Save on every game over, store purchase, or app close
create or replace function public.sf_auto_save(
  p_device_secret text,
  p_username text default '',
  p_tokens integer default 0,
  p_best_score integer default 0,
  p_best_clouds integer default 0,
  p_save_data jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_secret text := trim(coalesce(p_device_secret, ''));
  v_now timestamptz := now();
  v_uname text := left(trim(coalesce(p_username, '')), 16);
begin
  if length(v_secret) < 16 or length(v_secret) > 128 then
    return jsonb_build_object('ok', false, 'error', 'Invalid device secret');
  end if;

  insert into public.swishfish_saves (
    device_secret,
    username,
    tokens,
    best_score,
    best_clouds,
    save_data,
    updated_at
  )
  values (
    v_secret,
    nullif(v_uname, ''),
    greatest(0, coalesce(p_tokens, 0)),
    greatest(0, coalesce(p_best_score, 0)),
    greatest(0, coalesce(p_best_clouds, 0)),
    coalesce(p_save_data, '{}'::jsonb),
    v_now
  )
  on conflict (device_secret) do update set
    -- Keep claimed PIN username intact; only update display username if not yet PIN-claimed
    username = case
      when public.swishfish_saves.pin_hash is not null then public.swishfish_saves.username
      when v_uname <> '' then v_uname
      else public.swishfish_saves.username
    end,
    tokens = greatest(0, coalesce(p_tokens, 0)),
    best_score = greatest(public.swishfish_saves.best_score, greatest(0, coalesce(p_best_score, 0))),
    best_clouds = greatest(public.swishfish_saves.best_clouds, greatest(0, coalesce(p_best_clouds, 0))),
    save_data = coalesce(p_save_data, '{}'::jsonb),
    updated_at = v_now;

  return jsonb_build_object('ok', true, 'updated_at', v_now);
end;
$$;

-- RPC 3: Unified 1-Step "Username + 4-Digit PIN" Claim OR Instant Login
-- - If username is new: claims username + hashed PIN on current device save (keeps all guest wallet/progress!)
-- - If username already exists & PIN matches: logs in and returns the canonical device_secret + cloud save_data!
-- - If username exists & PIN is wrong: returns clear error without leaking data.
create or replace function public.sf_claim_or_login(
  p_username text,
  p_pin text,
  p_device_secret text,
  p_save_data jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_uname text := left(trim(coalesce(p_username, '')), 16);
  v_key text := lower(v_uname);
  v_pin text := trim(coalesce(p_pin, ''));
  v_secret text := trim(coalesce(p_device_secret, ''));
  v_existing public.swishfish_saves%rowtype;
  v_now timestamptz := now();
  v_tokens integer := greatest(0, coalesce((p_save_data->>'tokens')::integer, 0));
  v_best_score integer := greatest(0, coalesce((p_save_data->>'bestScore')::integer, 0));
  v_best_clouds integer := greatest(0, coalesce((p_save_data->>'bestClouds')::integer, 0));
begin
  if length(v_uname) < 2 or length(v_uname) > 16 then
    return jsonb_build_object('ok', false, 'error', 'Username must be 2–16 characters.');
  end if;

  if v_pin !~ '^[0-9]{4,6}$' then
    return jsonb_build_object('ok', false, 'error', 'PIN must be 4–6 digits (numbers only).');
  end if;

  if length(v_secret) < 16 or length(v_secret) > 128 then
    return jsonb_build_object('ok', false, 'error', 'Invalid device token.');
  end if;

  -- Check if this username is already claimed
  select * into v_existing
  from public.swishfish_saves
  where username_key = v_key
  limit 1;

  if found then
    -- Existing claimed username: verify PIN!
    if v_existing.pin_hash is not null and v_existing.pin_hash = extensions.crypt(v_pin, v_existing.pin_hash) then
      -- Clean up any temporary un-PINned guest row created on this device before signing in
      if v_secret <> v_existing.device_secret then
        delete from public.swishfish_saves
        where device_secret = v_secret
          and pin_hash is null;
      end if;

      return jsonb_build_object(
        'ok', true,
        'mode', 'login',
        'device_secret', v_existing.device_secret,
        'username', v_existing.username,
        'has_pin', true,
        'save_data', v_existing.save_data,
        'updated_at', v_existing.updated_at
      );
    else
      return jsonb_build_object(
        'ok', false,
        'error', 'That username is already taken, or the PIN is incorrect.'
      );
    end if;
  end if;

  -- Brand new username: claim it on this device's save row (or create row if not saved yet)
  insert into public.swishfish_saves (
    device_secret,
    username,
    username_key,
    pin_hash,
    tokens,
    best_score,
    best_clouds,
    save_data,
    updated_at
  )
  values (
    v_secret,
    v_uname,
    v_key,
    extensions.crypt(v_pin, extensions.gen_salt('bf')),
    v_tokens,
    v_best_score,
    v_best_clouds,
    coalesce(p_save_data, '{}'::jsonb),
    v_now
  )
  on conflict (device_secret) do update set
    username = v_uname,
    username_key = v_key,
    pin_hash = extensions.crypt(v_pin, extensions.gen_salt('bf')),
    tokens = greatest(public.swishfish_saves.tokens, v_tokens),
    best_score = greatest(public.swishfish_saves.best_score, v_best_score),
    best_clouds = greatest(public.swishfish_saves.best_clouds, v_best_clouds),
    save_data = coalesce(p_save_data, '{}'::jsonb),
    updated_at = v_now;

  return jsonb_build_object(
    'ok', true,
    'mode', 'created',
    'device_secret', v_secret,
    'username', v_uname,
    'has_pin', true,
    'save_data', coalesce(p_save_data, '{}'::jsonb),
    'updated_at', v_now
  );
end;
$$;

grant execute on function public.sf_auto_load(text) to anon, authenticated;
grant execute on function public.sf_auto_save(text, text, integer, integer, integer, jsonb) to anon, authenticated;
grant execute on function public.sf_claim_or_login(text, text, text, jsonb) to anon, authenticated;
