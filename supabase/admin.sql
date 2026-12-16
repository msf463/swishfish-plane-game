-- SwishFish: The Plane Game — Secure Admin Analytics Portal Backend
-- Run this once in your Supabase SQL Editor:
--   https://supabase.com/dashboard/project/kwnoveidckgcykfugmrn/sql/new
--
-- TIP: Replace 'SwishFishAdmin2026!' below with your own secret password before running
-- (or change it anytime inside the Admin Portal via the "Password" button).

create extension if not exists pgcrypto with schema extensions;

-- 1. Admin Credentials & Session Tables (strict RLS: zero direct client access; RPC-only!)
create table if not exists public.swishfish_admin_config (
  id smallint primary key default 1 check (id = 1),
  password_hash text not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.swishfish_admin_sessions (
  token_hash text primary key,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  last_used_at timestamptz not null default now()
);

create index if not exists idx_sf_admin_sessions_exp on public.swishfish_admin_sessions (expires_at);

alter table public.swishfish_admin_config enable row level security;
alter table public.swishfish_admin_sessions enable row level security;

-- Bootstrap initial admin password once (re-running this script will NOT overwrite an existing password)
do $$
declare
  v_initial_password text := 'SwishFishAdmin2026!';
begin
  insert into public.swishfish_admin_config (id, password_hash, updated_at)
  values (1, extensions.crypt(v_initial_password, extensions.gen_salt('bf')), now())
  on conflict (id) do nothing;
end;
$$;

-- 2. Also allow Santa's Sleigh ('Sleigh') & Pixel Dragon ('Dragon') on leaderboard score submissions
do $$
declare
  v_con text;
begin
  for v_con in
    select c.conname
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'swishfish_scores'
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) ilike '%aircraft%'
  loop
    execute format('alter table public.swishfish_scores drop constraint if exists %I', v_con);
  end loop;

  alter table public.swishfish_scores
    add constraint swishfish_scores_aircraft_check
    check (aircraft in ('Plane', 'Balloon', 'Unidentified', 'Pinkie', 'Sleigh', 'Dragon'));
exception when others then
  -- Safe no-op if swishfish_scores is not created yet
  null;
end;
$$;

create or replace function public.submit_swishfish_score(
  p_player_id text,
  p_callsign text,
  p_score integer,
  p_clouds integer default 0,
  p_aircraft text default 'Plane',
  p_speed_mode smallint default 0,
  p_control_mode smallint default 1
)
returns table (
  all_time_rank bigint,
  best_score integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_callsign text;
  v_recent_count integer;
  v_best integer;
  v_rank bigint;
begin
  if p_player_id is null or char_length(trim(p_player_id)) < 8 or char_length(p_player_id) > 64 then
    raise exception 'Invalid player_id';
  end if;

  v_callsign := trim(regexp_replace(coalesce(p_callsign, ''), '[^a-zA-Z0-9 _-]', '', 'g'));
  v_callsign := left(regexp_replace(v_callsign, '\s+', ' ', 'g'), 16);
  if char_length(v_callsign) < 2 then
    raise exception 'Callsign must be at least 2 characters';
  end if;

  if p_score is null or p_score <= 0 or p_score > 5000000 then
    raise exception 'Score out of valid range';
  end if;

  if p_clouds is null or p_clouds < 0 or p_clouds > 10000 then
    raise exception 'Clouds out of valid range';
  end if;

  if p_aircraft not in ('Plane', 'Balloon', 'Unidentified', 'Pinkie', 'Sleigh', 'Dragon') then
    raise exception 'Invalid aircraft';
  end if;

  select count(*) into v_recent_count
  from public.swishfish_scores s
  where s.player_id = p_player_id
    and s.created_at > now() - interval '5 seconds';

  if v_recent_count = 0 then
    insert into public.swishfish_scores (player_id, callsign, score, clouds, aircraft, speed_mode, control_mode)
    values (p_player_id, v_callsign, p_score, p_clouds, p_aircraft, coalesce(p_speed_mode, 0), coalesce(p_control_mode, 1));
  end if;

  update public.swishfish_scores s
  set callsign = v_callsign
  where s.player_id = p_player_id
    and s.callsign <> v_callsign;

  with best_per_user as (
    select lower(s.callsign) as uname, max(s.score) as top_score
    from public.swishfish_scores s
    group by lower(s.callsign)
  ),
  ranked as (
    select bu.uname, bu.top_score, rank() over (order by bu.top_score desc) as rnk
    from best_per_user bu
  )
  select r.rnk, r.top_score into v_rank, v_best
  from ranked r
  where r.uname = lower(v_callsign);

  return query select v_rank, v_best;
end;
$$;

grant execute on function public.submit_swishfish_score(text, text, integer, integer, text, smallint, smallint) to anon, authenticated;

-- 3. Defensive JSONB parsing helpers (prevent malformed legacy save values from breaking analytics)
create or replace function public.sf_safe_int(val text)
returns integer
language sql
immutable
as $$
  select case
    when val is not null and val ~ '^-?[0-9]+(\.[0-9]+)?$'
      then greatest(0, least(2147483647, round(val::numeric))::integer)
    else 0
  end;
$$;

create or replace function public.sf_safe_bool(val text)
returns boolean
language sql
immutable
as $$
  select lower(coalesce(val, '')) in ('true', 't', '1');
$$;

-- Internal session verifier (not granted to anon/authenticated)
create or replace function public.sf_admin_verify_session(p_session_token text)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_tok text := trim(coalesce(p_session_token, ''));
  v_hash text;
begin
  if length(v_tok) < 32 or length(v_tok) > 128 then
    return false;
  end if;

  v_hash := encode(extensions.digest(convert_to(v_tok, 'utf8'), 'sha256'), 'hex');

  update public.swishfish_admin_sessions
  set last_used_at = now()
  where token_hash = v_hash
    and expires_at > now();

  return found;
end;
$$;

revoke all on function public.sf_admin_verify_session(text) from public, anon, authenticated;

-- 4. RPC: Admin Login (verifies bcrypt password and issues a 30-day opaque session token)
create or replace function public.sf_admin_login(p_password text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_pw text := coalesce(p_password, '');
  v_cfg public.swishfish_admin_config%rowtype;
  v_token text;
  v_hash text;
  v_exp timestamptz := now() + interval '30 days';
begin
  select * into v_cfg
  from public.swishfish_admin_config
  where id = 1
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Admin password has not been initialized yet.');
  end if;

  if length(v_pw) < 1 or v_cfg.password_hash <> extensions.crypt(v_pw, v_cfg.password_hash) then
    return jsonb_build_object('ok', false, 'error', 'Incorrect admin password.');
  end if;

  delete from public.swishfish_admin_sessions where expires_at <= now();

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  v_hash := encode(extensions.digest(convert_to(v_token, 'utf8'), 'sha256'), 'hex');

  insert into public.swishfish_admin_sessions (token_hash, created_at, expires_at, last_used_at)
  values (v_hash, now(), v_exp, now());

  return jsonb_build_object(
    'ok', true,
    'session_token', v_token,
    'expires_at', v_exp
  );
end;
$$;

-- 5. RPC: Admin Logout (revokes current session token)
create or replace function public.sf_admin_logout(p_session_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_tok text := trim(coalesce(p_session_token, ''));
begin
  if length(v_tok) >= 32 then
    delete from public.swishfish_admin_sessions
    where token_hash = encode(extensions.digest(convert_to(v_tok, 'utf8'), 'sha256'), 'hex');
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- 6. RPC: Change Admin Password (requires active session + current password)
create or replace function public.sf_admin_change_password(
  p_session_token text,
  p_current_password text,
  p_new_password text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_cfg public.swishfish_admin_config%rowtype;
  v_cur text := coalesce(p_current_password, '');
  v_new text := coalesce(p_new_password, '');
  v_cur_hash text;
begin
  if not public.sf_admin_verify_session(p_session_token) then
    return jsonb_build_object('ok', false, 'unauthorized', true, 'error', 'Session expired. Please sign in again.');
  end if;

  if length(v_new) < 8 or length(v_new) > 128 then
    return jsonb_build_object('ok', false, 'error', 'New password must be at least 8 characters.');
  end if;

  select * into v_cfg from public.swishfish_admin_config where id = 1 limit 1;
  if not found or v_cfg.password_hash <> extensions.crypt(v_cur, v_cfg.password_hash) then
    return jsonb_build_object('ok', false, 'error', 'Current password is incorrect.');
  end if;

  update public.swishfish_admin_config
  set password_hash = extensions.crypt(v_new, extensions.gen_salt('bf')),
      updated_at = now()
  where id = 1;

  -- Revoke all other active sessions on other devices
  v_cur_hash := encode(extensions.digest(convert_to(trim(p_session_token), 'utf8'), 'sha256'), 'hex');
  delete from public.swishfish_admin_sessions where token_hash <> v_cur_hash;

  return jsonb_build_object('ok', true);
end;
$$;

-- 7. RPC: Delete a Leaderboard Score Row (moderation)
create or replace function public.sf_admin_delete_score(
  p_session_token text,
  p_score_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public.sf_admin_verify_session(p_session_token) then
    return jsonb_build_object('ok', false, 'unauthorized', true, 'error', 'Session expired. Please sign in again.');
  end if;

  delete from public.swishfish_scores where id = p_score_id;
  return jsonb_build_object('ok', true, 'deleted', found);
end;
$$;

-- 8. RPC: Full Admin Analytics Dashboard Payload
create or replace function public.sf_admin_dashboard(
  p_session_token text,
  p_days integer default 30
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_days integer := greatest(7, least(90, coalesce(p_days, 30)));
  v_today text := to_char((now() at time zone 'utc')::date, 'YYYY-MM-DD');
  v_7d_start text := to_char(((now() at time zone 'utc')::date - 6), 'YYYY-MM-DD');
  v_summary jsonb;
  v_fleet jsonb;
  v_daily jsonb;
  v_pilots jsonb;
  v_recent_runs jsonb;
begin
  if not public.sf_admin_verify_session(p_session_token) then
    return jsonb_build_object('ok', false, 'unauthorized', true, 'error', 'Session expired. Please sign in again.');
  end if;

  -- A. Summary KPIs
  with saves_parsed as (
    select
      s.id,
      coalesce(nullif(trim(s.username), ''), nullif(trim(s.save_data->>'callsign'), ''), 'Guest Pilot') as pilot_name,
      (s.pin_hash is not null and length(s.pin_hash) > 0) as has_pin,
      greatest(s.tokens, public.sf_safe_int(s.save_data->>'tokens')) as tokens,
      public.sf_safe_int(s.save_data->>'lifetimeTokens') as lifetime_tokens,
      greatest(s.best_score, public.sf_safe_int(s.save_data->>'bestScore')) as best_score,
      greatest(s.best_clouds, public.sf_safe_int(s.save_data->>'bestClouds')) as best_clouds,
      public.sf_safe_int(s.save_data->>'gamesPlayed') as games_played,
      public.sf_safe_int(s.save_data->>'playTimeSec') as play_time_sec,
      public.sf_safe_int(s.save_data->>'flightTimeSec') as flight_time_sec,
      public.sf_safe_int(s.save_data->>'purchasesCount') as purchases_count,
      coalesce(nullif(s.save_data->>'selectedCharacter', ''), 'Plane') as selected_character,
      public.sf_safe_bool(s.save_data->>'christmasOwned') as christmas_owned,
      public.sf_safe_bool(s.save_data->>'christmasEnabled') as christmas_enabled,
      (public.sf_safe_bool(s.save_data->>'spaceUnlocked') or greatest(s.best_score, public.sf_safe_int(s.save_data->>'bestScore')) >= 15000) as space_unlocked,
      public.sf_safe_bool(s.save_data->>'tutorialCompleted') as tutorial_completed,
      public.sf_safe_int(s.save_data->>'controlMode') as control_mode,
      public.sf_safe_int(s.save_data->>'speedMode') as speed_mode,
      s.created_at,
      s.updated_at,
      s.save_data
    from public.swishfish_saves s
  ),
  daily_flat as (
    select
      d.key as day_str,
      public.sf_safe_int(d.value->>'g') as g,
      public.sf_safe_int(d.value->>'p') as p,
      public.sf_safe_int(d.value->>'f') as f
    from public.swishfish_saves s
    cross join lateral jsonb_each(
      case when jsonb_typeof(s.save_data->'dailyStats') = 'object'
        then s.save_data->'dailyStats'
        else '{}'::jsonb
      end
    ) as d(key, value)
    where d.key ~ '^\d{4}-\d{2}-\d{2}$'
  ),
  top_holder as (
    select pilot_name, best_score
    from saves_parsed
    order by best_score desc, updated_at asc
    limit 1
  ),
  lb_stats as (
    select
      count(*)::integer as total_runs,
      coalesce(max(score), 0)::integer as max_lb_score
    from public.swishfish_scores
  )
  select jsonb_build_object(
    'total_pilots', (select count(*)::integer from saves_parsed),
    'pin_pilots', (select count(*) filter (where has_pin)::integer from saves_parsed),
    'active_24h', (select count(*) filter (where updated_at >= now() - interval '24 hours')::integer from saves_parsed),
    'active_7d', (select count(*) filter (where updated_at >= now() - interval '7 days')::integer from saves_parsed),
    'active_30d', (select count(*) filter (where updated_at >= now() - interval '30 days')::integer from saves_parsed),
    'new_7d', (select count(*) filter (where created_at >= now() - interval '7 days')::integer from saves_parsed),
    'total_games', (select coalesce(sum(games_played), 0)::bigint from saves_parsed),
    'total_play_sec', (select coalesce(sum(play_time_sec), 0)::bigint from saves_parsed),
    'total_flight_sec', (select coalesce(sum(flight_time_sec), 0)::bigint from saves_parsed),
    'total_leaderboard_runs', (select total_runs from lb_stats),
    'games_today', (select coalesce(sum(g) filter (where day_str = v_today), 0)::bigint from daily_flat),
    'play_sec_today', (select coalesce(sum(p) filter (where day_str = v_today), 0)::bigint from daily_flat),
    'flight_sec_today', (select coalesce(sum(f) filter (where day_str = v_today), 0)::bigint from daily_flat),
    'games_7d', (select coalesce(sum(g) filter (where day_str >= v_7d_start), 0)::bigint from daily_flat),
    'play_sec_7d', (select coalesce(sum(p) filter (where day_str >= v_7d_start), 0)::bigint from daily_flat),
    'top_score', greatest(coalesce((select best_score from top_holder), 0), (select max_lb_score from lb_stats)),
    'top_pilot', coalesce((select pilot_name from top_holder), '—'),
    'avg_best_score', coalesce((select round(avg(best_score))::integer from saves_parsed where best_score > 0), 0),
    'total_tokens_held', (select coalesce(sum(tokens), 0)::bigint from saves_parsed),
    'total_lifetime_tokens', (select coalesce(sum(lifetime_tokens), 0)::bigint from saves_parsed),
    'total_purchases', (select coalesce(sum(purchases_count), 0)::bigint from saves_parsed),
    'christmas_owned_count', (select count(*) filter (where christmas_owned)::integer from saves_parsed),
    'christmas_active_count', (select count(*) filter (where christmas_owned and christmas_enabled)::integer from saves_parsed),
    'space_unlocked_count', (select count(*) filter (where space_unlocked)::integer from saves_parsed),
    'tutorial_completed_count', (select count(*) filter (where tutorial_completed)::integer from saves_parsed),
    'auto_mode_count', (select count(*) filter (where control_mode = 0)::integer from saves_parsed),
    'manual_mode_count', (select count(*) filter (where control_mode <> 0)::integer from saves_parsed),
    'super_fast_count', (select count(*) filter (where speed_mode = 1)::integer from saves_parsed),
    'fast_count', (select count(*) filter (where speed_mode <> 1)::integer from saves_parsed)
  ) into v_summary;

  -- B. Fleet Ownership & Active Selection Breakdown
  with crafts(id, label) as (
    values
      ('Plane', 'Wishe Plane'),
      ('Balloon', 'Balloon'),
      ('Unidentified', 'Unidentified UFO'),
      ('Pinkie', 'Pretty In Pink'),
      ('Sleigh', 'Santa''s Sleigh')
  )
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', c.id,
      'label', c.label,
      'selected_count', (
        select count(*)::integer
        from public.swishfish_saves s
        where coalesce(nullif(s.save_data->>'selectedCharacter', ''), 'Plane') = c.id
      ),
      'owned_count', (
        select count(*)::integer
        from public.swishfish_saves s
        where c.id = 'Plane'
           or public.sf_safe_bool(s.save_data->'ownedCharacters'->>c.id)
           or (c.id = 'Sleigh' and public.sf_safe_bool(s.save_data->>'christmasOwned'))
      )
    )
  ), '[]'::jsonb)
  into v_fleet
  from crafts c;

  -- C. Day-by-day Activity Series (last v_days UTC days)
  with days as (
    select
      gs::date as day_date,
      to_char(gs::date, 'YYYY-MM-DD') as day_str
    from generate_series(
      (now() at time zone 'utc')::date - (v_days - 1),
      (now() at time zone 'utc')::date,
      interval '1 day'
    ) gs
  ),
  daily_from_saves as (
    select
      d.key as day_str,
      sum(public.sf_safe_int(d.value->>'g'))::integer as games,
      sum(public.sf_safe_int(d.value->>'p'))::integer as play_sec,
      sum(public.sf_safe_int(d.value->>'f'))::integer as flight_sec,
      count(distinct s.id) filter (
        where public.sf_safe_int(d.value->>'g') > 0 or public.sf_safe_int(d.value->>'p') > 0
      )::integer as active_from_log
    from public.swishfish_saves s
    cross join lateral jsonb_each(
      case when jsonb_typeof(s.save_data->'dailyStats') = 'object'
        then s.save_data->'dailyStats'
        else '{}'::jsonb
      end
    ) as d(key, value)
    where d.key ~ '^\d{4}-\d{2}-\d{2}$'
    group by d.key
  ),
  saves_updated_by_day as (
    select
      to_char((updated_at at time zone 'utc')::date, 'YYYY-MM-DD') as day_str,
      count(*)::integer as touched_pilots
    from public.swishfish_saves
    where updated_at >= now() - (v_days || ' days')::interval
    group by 1
  ),
  saves_created_by_day as (
    select
      to_char((created_at at time zone 'utc')::date, 'YYYY-MM-DD') as day_str,
      count(*)::integer as new_pilots
    from public.swishfish_saves
    where created_at >= now() - (v_days || ' days')::interval
    group by 1
  ),
  lb_by_day as (
    select
      to_char((created_at at time zone 'utc')::date, 'YYYY-MM-DD') as day_str,
      count(*)::integer as lb_runs,
      count(distinct lower(callsign))::integer as lb_pilots
    from public.swishfish_scores
    where created_at >= now() - (v_days || ' days')::interval
    group by 1
  )
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'day', dy.day_str,
      'games', greatest(coalesce(ds.games, 0), coalesce(lb.lb_runs, 0)),
      'logged_games', coalesce(ds.games, 0),
      'lb_runs', coalesce(lb.lb_runs, 0),
      'play_sec', coalesce(ds.play_sec, 0),
      'flight_sec', coalesce(ds.flight_sec, 0),
      'active_pilots', greatest(coalesce(ds.active_from_log, 0), coalesce(su.touched_pilots, 0), coalesce(lb.lb_pilots, 0)),
      'new_pilots', coalesce(sc.new_pilots, 0)
    ) order by dy.day_date asc
  ), '[]'::jsonb)
  into v_daily
  from days dy
  left join daily_from_saves ds on ds.day_str = dy.day_str
  left join saves_updated_by_day su on su.day_str = dy.day_str
  left join saves_created_by_day sc on sc.day_str = dy.day_str
  left join lb_by_day lb on lb.day_str = dy.day_str;

  -- D. Per-Pilot Directory (up to 300 most recently active pilots)
  select coalesce(jsonb_agg(row_obj), '[]'::jsonb)
  into v_pilots
  from (
    select jsonb_build_object(
      'id', s.id,
      'name', coalesce(nullif(trim(s.username), ''), nullif(trim(s.save_data->>'callsign'), ''), 'Guest Pilot'),
      'has_pin', (s.pin_hash is not null and length(s.pin_hash) > 0),
      'games_played', public.sf_safe_int(s.save_data->>'gamesPlayed'),
      'play_time_sec', public.sf_safe_int(s.save_data->>'playTimeSec'),
      'flight_time_sec', public.sf_safe_int(s.save_data->>'flightTimeSec'),
      'best_score', greatest(s.best_score, public.sf_safe_int(s.save_data->>'bestScore')),
      'best_clouds', greatest(s.best_clouds, public.sf_safe_int(s.save_data->>'bestClouds')),
      'tokens', greatest(s.tokens, public.sf_safe_int(s.save_data->>'tokens')),
      'lifetime_tokens', public.sf_safe_int(s.save_data->>'lifetimeTokens'),
      'purchases_count', public.sf_safe_int(s.save_data->>'purchasesCount'),
      'selected_character', coalesce(nullif(s.save_data->>'selectedCharacter', ''), 'Plane'),
      'owned_characters', coalesce(s.save_data->'ownedCharacters', '{"Plane":true}'::jsonb),
      'upgrades', coalesce(s.save_data->'upgrades', '{}'::jsonb),
      'trophies_count', case
        when jsonb_typeof(s.save_data->'achievements') = 'object'
          then (select count(*)::integer from jsonb_object_keys(s.save_data->'achievements'))
        else 0
      end,
      'christmas_owned', public.sf_safe_bool(s.save_data->>'christmasOwned'),
      'christmas_enabled', (public.sf_safe_bool(s.save_data->>'christmasOwned') and public.sf_safe_bool(s.save_data->>'christmasEnabled')),
      'space_unlocked', (public.sf_safe_bool(s.save_data->>'spaceUnlocked') or greatest(s.best_score, public.sf_safe_int(s.save_data->>'bestScore')) >= 15000),
      'tutorial_completed', public.sf_safe_bool(s.save_data->>'tutorialCompleted'),
      'speed_mode', public.sf_safe_int(s.save_data->>'speedMode'),
      'control_mode', public.sf_safe_int(s.save_data->>'controlMode'),
      'daily_stats', case
        when jsonb_typeof(s.save_data->'dailyStats') = 'object'
          then s.save_data->'dailyStats'
        else '{}'::jsonb
      end,
      'created_at', s.created_at,
      'updated_at', s.updated_at
    ) as row_obj
    from public.swishfish_saves s
    order by s.updated_at desc
    limit 300
  ) sub;

  -- E. Recent Leaderboard Flights (latest 50)
  select coalesce(jsonb_agg(run_obj), '[]'::jsonb)
  into v_recent_runs
  from (
    select jsonb_build_object(
      'id', r.id,
      'callsign', r.callsign,
      'score', r.score,
      'clouds', r.clouds,
      'aircraft', r.aircraft,
      'speed_mode', r.speed_mode,
      'control_mode', r.control_mode,
      'created_at', r.created_at
    ) as run_obj
    from public.swishfish_scores r
    order by r.created_at desc
    limit 50
  ) sub;

  return jsonb_build_object(
    'ok', true,
    'generated_at', now(),
    'days', v_days,
    'summary', v_summary,
    'fleet_breakdown', v_fleet,
    'daily_series', v_daily,
    'pilots', v_pilots,
    'recent_runs', v_recent_runs
  );
end;
$$;

grant execute on function public.sf_admin_login(text) to anon, authenticated;
grant execute on function public.sf_admin_logout(text) to anon, authenticated;
grant execute on function public.sf_admin_change_password(text, text, text) to anon, authenticated;
grant execute on function public.sf_admin_delete_score(text, uuid) to anon, authenticated;
grant execute on function public.sf_admin_dashboard(text, integer) to anon, authenticated;
