-- SwishFish Maze Wars — Online Multiplayer, Matchmaking, Friend Rooms & Unified Ranking Schema
-- Shares player identity (device_secret & claimed Username/PIN) with public.swishfish_saves!
-- All client access goes strictly through SECURITY DEFINER RPCs (RLS enabled with zero raw anon policies).

create extension if not exists pgcrypto with schema extensions;

-- 1. Player Maze Wars Competitive Profile (1 row per SwishFish device_secret)
create table if not exists public.maze_wars_profiles (
  id uuid primary key default gen_random_uuid(),
  device_secret text not null unique,
  username text not null default 'SwishPlayer',
  -- Campaign speedrun & completion stats
  campaign_best_times jsonb not null default '{}'::jsonb,
  campaign_best_lives jsonb not null default '{}'::jsonb,
  highest_level_cleared integer not null default 0,
  campaign_clears integer not null default 0,
  campaign_score integer not null default 0,
  -- Persistent unlocks earned in Campaign (usable in Ranked PvP & Friend Matches!)
  unlocked_assets jsonb not null default '{"prism":false,"drake":false}'::jsonb,
  -- Multiplayer Elo & Ranked Record
  pvp_elo integer not null default 1000,
  pvp_wins integer not null default 0,
  pvp_losses integer not null default 0,
  pvp_streak integer not null default 0,
  pvp_best_streak integer not null default 0,
  pvp_ranked_wins integer not null default 0,
  pvp_ranked_losses integer not null default 0,
  ai_ranked_wins integer not null default 0,
  ai_ranked_losses integer not null default 0,
  -- Unified Rating combining PvP Elo + Campaign Speed Skill
  overall_mmr integer not null default 1000,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_mw_profiles_overall_mmr on public.maze_wars_profiles (overall_mmr desc);
create index if not exists idx_mw_profiles_pvp_elo on public.maze_wars_profiles (pvp_elo desc, pvp_wins desc);
create index if not exists idx_mw_profiles_campaign on public.maze_wars_profiles (campaign_score desc, highest_level_cleared desc);

alter table public.maze_wars_profiles enable row level security;

-- 2. Public Ranked Matchmaking Queue
create table if not exists public.maze_wars_queue (
  id uuid primary key default gen_random_uuid(),
  device_secret text not null unique,
  profile_id uuid not null references public.maze_wars_profiles(id) on delete cascade,
  username text not null,
  overall_mmr integer not null default 1000,
  unlocked_assets jsonb not null default '{"prism":false,"drake":false}'::jsonb,
  joined_at timestamptz not null default now(),
  last_ping timestamptz not null default now()
);

create index if not exists idx_mw_queue_mmr on public.maze_wars_queue (overall_mmr, last_ping);

alter table public.maze_wars_queue enable row level security;

-- 3. Matches Table (Public Ranked PvP, Private Friend Rooms, & Ranked AI Match History)
create table if not exists public.maze_wars_matches (
  id uuid primary key default gen_random_uuid(),
  room_code text unique,
  mode text not null default 'ranked', -- 'ranked' | 'friend' | 'ranked_ai'
  status text not null default 'waiting', -- 'waiting' | 'active' | 'finished' | 'cancelled'
  map_index integer not null default 0,
  seed integer not null default 1337,
  p1_profile_id uuid references public.maze_wars_profiles(id) on delete set null,
  p1_secret text not null,
  p1_name text not null,
  p1_mmr integer not null default 1000,
  p1_unlocks jsonb not null default '{"prism":false,"drake":false}'::jsonb,
  p2_profile_id uuid references public.maze_wars_profiles(id) on delete set null,
  p2_secret text,
  p2_name text,
  p2_mmr integer,
  p2_unlocks jsonb not null default '{"prism":false,"drake":false}'::jsonb,
  winner_slot integer, -- 1 or 2
  p1_elo_delta integer not null default 0,
  p2_elo_delta integer not null default 0,
  duration_sec numeric(8,2),
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);

create index if not exists idx_mw_matches_room on public.maze_wars_matches (room_code) where status = 'waiting';
create index if not exists idx_mw_matches_active_p1 on public.maze_wars_matches (p1_secret, created_at desc) where status = 'active';
create index if not exists idx_mw_matches_active_p2 on public.maze_wars_matches (p2_secret, created_at desc) where status = 'active';

alter table public.maze_wars_matches enable row level security;

-- Helper: Compute per-level Campaign Speed Score (max 600 pts across Levels 1-10)
-- Par clear times scale from 75s (Lv.1) up to 165s (Lv.10).
-- Beating par time earns full speed bonus; slower clears still earn solid completion + lives points.
create or replace function public.mw_compute_campaign_score(
  p_best_times jsonb,
  p_best_lives jsonb
)
returns integer
language plpgsql
immutable
as $$
declare
  v_lv integer;
  v_time numeric;
  v_lives integer;
  v_par numeric;
  v_max_pts numeric;
  v_base_pts numeric;
  v_speed_pts numeric;
  v_life_pts numeric;
  v_total numeric := 0;
begin
  for v_lv in 1..10 loop
    if p_best_times ? (v_lv::text) then
      v_time := greatest(10, coalesce((p_best_times->>(v_lv::text))::numeric, 300));
      v_lives := greatest(1, least(25, coalesce((p_best_lives->>(v_lv::text))::integer, 1)));
      -- Max points per level: Lv1=33 .. Lv10=87 (sum = 600)
      v_max_pts := 27 + (v_lv * 6);
      -- Target par clear time: Lv1=75s .. Lv10=165s
      v_par := 65 + (v_lv * 10);

      -- 40% completion + 45% speed efficiency + 15% lives preserved
      v_base_pts := v_max_pts * 0.40;
      v_speed_pts := v_max_pts * 0.45 * least(1.0, greatest(0.15, (v_par * 2.2 - v_time) / (v_par * 1.2)));
      v_life_pts := v_max_pts * 0.15 * least(1.0, v_lives::numeric / 20.0);

      v_total := v_total + v_base_pts + v_speed_pts + v_life_pts;
    end if;
  end loop;
  return least(600, round(v_total)::integer);
end;
$$;

-- Helper: Compute unified Overall MMR from PvP Elo + Campaign Skill Score
create or replace function public.mw_compute_overall_mmr(
  p_pvp_elo integer,
  p_campaign_score integer
)
returns integer
language sql
immutable
as $$
  select greatest(100, coalesce(p_pvp_elo, 1000) + round(coalesce(p_campaign_score, 0) * 0.65)::integer);
$$;

-- Helper: Serialize profile row safely (never exposes device_secret!)
create or replace function public.mw_profile_to_json(v_row public.maze_wars_profiles)
returns jsonb
language sql
stable
as $$
  select jsonb_build_object(
    'id', v_row.id,
    'username', v_row.username,
    'overall_mmr', v_row.overall_mmr,
    'pvp_elo', v_row.pvp_elo,
    'campaign_score', v_row.campaign_score,
    'highest_level_cleared', v_row.highest_level_cleared,
    'campaign_clears', v_row.campaign_clears,
    'campaign_best_times', v_row.campaign_best_times,
    'campaign_best_lives', v_row.campaign_best_lives,
    'unlocked_assets', v_row.unlocked_assets,
    'pvp_wins', v_row.pvp_wins,
    'pvp_losses', v_row.pvp_losses,
    'pvp_streak', v_row.pvp_streak,
    'pvp_best_streak', v_row.pvp_best_streak,
    'pvp_ranked_wins', v_row.pvp_ranked_wins,
    'pvp_ranked_losses', v_row.pvp_ranked_losses,
    'ai_ranked_wins', v_row.ai_ranked_wins,
    'ai_ranked_losses', v_row.ai_ranked_losses,
    'updated_at', v_row.updated_at
  );
$$;

-- Helper: Serialize match row safely (never exposes opponent device_secret!)
create or replace function public.mw_match_to_json(v_m public.maze_wars_matches)
returns jsonb
language sql
stable
as $$
  select jsonb_build_object(
    'id', v_m.id,
    'room_code', v_m.room_code,
    'mode', v_m.mode,
    'status', v_m.status,
    'map_index', v_m.map_index,
    'seed', v_m.seed,
    'p1_name', v_m.p1_name,
    'p1_mmr', v_m.p1_mmr,
    'p1_unlocks', v_m.p1_unlocks,
    'p2_name', v_m.p2_name,
    'p2_mmr', v_m.p2_mmr,
    'p2_unlocks', v_m.p2_unlocks,
    'winner_slot', v_m.winner_slot,
    'p1_elo_delta', v_m.p1_elo_delta,
    'p2_elo_delta', v_m.p2_elo_delta,
    'started_at', v_m.started_at
  );
$$;

-- RPC 1: Sync / Load Maze Wars Profile (verified SwishFish Username + PIN accounts only — guests never pollute leaderboard!)
create or replace function public.mw_sync_profile(
  p_device_secret text,
  p_username text default '',
  p_unlocked_assets jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_secret text := trim(coalesce(p_device_secret, ''));
  v_save_uname text;
  v_has_pin boolean := false;
  v_uname text;
  v_row public.maze_wars_profiles%rowtype;
  v_rank integer;
  v_queue_count integer;
begin
  if length(v_secret) < 16 or length(v_secret) > 128 then
    return jsonb_build_object('ok', false, 'error', 'Invalid device secret');
  end if;

  select count(*) into v_queue_count
  from public.maze_wars_queue
  where last_ping > now() - interval '25 seconds';

  -- Pull canonical SwishFish username & PIN state from shared swishfish_saves table
  select username, (pin_hash is not null and length(pin_hash) > 0)
  into v_save_uname, v_has_pin
  from public.swishfish_saves
  where device_secret = v_secret
  limit 1;

  -- Anonymous guests without a claimed SwishFish Username + PIN do NOT get added to maze_wars_profiles!
  if not coalesce(v_has_pin, false) or nullif(trim(coalesce(v_save_uname, '')), '') is null then
    return jsonb_build_object(
      'ok', true,
      'has_pin', false,
      'is_guest', true,
      'rank', null,
      'queue_count', v_queue_count,
      'profile', null
    );
  end if;

  v_uname := left(trim(v_save_uname), 16);

  insert into public.maze_wars_profiles (
    device_secret,
    username,
    unlocked_assets,
    updated_at
  )
  values (
    v_secret,
    v_uname,
    jsonb_build_object(
      'prism', coalesce((p_unlocked_assets->>'prism')::boolean, false),
      'drake', coalesce((p_unlocked_assets->>'drake')::boolean, false)
    ),
    now()
  )
  on conflict (device_secret) do update set
    username = v_uname,
    -- Unlocks are sticky permanent once earned!
    unlocked_assets = jsonb_build_object(
      'prism', coalesce((public.maze_wars_profiles.unlocked_assets->>'prism')::boolean, false)
               or coalesce((p_unlocked_assets->>'prism')::boolean, false),
      'drake', coalesce((public.maze_wars_profiles.unlocked_assets->>'drake')::boolean, false)
               or coalesce((p_unlocked_assets->>'drake')::boolean, false)
    ),
    updated_at = now()
  returning * into v_row;

  -- Compute exact rank strictly among verified PIN accounts matching leaderboard tie-break order
  select r.rk into v_rank
  from (
    select
      p.id,
      row_number() over (order by p.overall_mmr desc, p.pvp_wins desc, p.campaign_score desc, p.created_at asc) as rk
    from public.maze_wars_profiles p
    join public.swishfish_saves s on s.device_secret = p.device_secret
    where s.pin_hash is not null and length(s.pin_hash) > 0
  ) r
  where r.id = v_row.id;

  return jsonb_build_object(
    'ok', true,
    'has_pin', true,
    'is_guest', false,
    'rank', v_rank,
    'queue_count', v_queue_count,
    'profile', public.mw_profile_to_json(v_row)
  );
end;
$$;

-- RPC 2: Record Campaign Level Clear (tracks best clear speed per level & updates Campaign Skill Score + Overall MMR!)
create or replace function public.mw_record_campaign_clear(
  p_device_secret text,
  p_level integer,
  p_duration_sec numeric,
  p_lives_left integer,
  p_unlocked_assets jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_secret text := trim(coalesce(p_device_secret, ''));
  v_row public.maze_wars_profiles%rowtype;
  v_times jsonb;
  v_lives jsonb;
  v_prev_time numeric;
  v_prev_lives integer;
  v_is_pb boolean := false;
  v_old_mmr integer;
  v_new_cscore integer;
  v_new_mmr integer;
  v_dur numeric := greatest(8.0, least(1800.0, coalesce(p_duration_sec, 120.0)));
  v_lv_key text := p_level::text;
begin
  if length(v_secret) < 16 or p_level < 1 or p_level > 10 then
    return jsonb_build_object('ok', false, 'error', 'Invalid campaign clear payload');
  end if;

  -- Ensure profile exists
  perform public.mw_sync_profile(v_secret, '', p_unlocked_assets);

  select * into v_row
  from public.maze_wars_profiles
  where device_secret = v_secret
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Create a SwishFish Username + PIN to save ranked progress.');
  end if;

  v_old_mmr := v_row.overall_mmr;
  v_times := coalesce(v_row.campaign_best_times, '{}'::jsonb);
  v_lives := coalesce(v_row.campaign_best_lives, '{}'::jsonb);

  if not (v_times ? v_lv_key) or v_dur < (v_times->>v_lv_key)::numeric then
    v_times := jsonb_set(v_times, array[v_lv_key], to_jsonb(round(v_dur, 1)));
    v_is_pb := true;
  end if;

  v_prev_lives := coalesce((v_lives->>v_lv_key)::integer, 0);
  if p_lives_left > v_prev_lives then
    v_lives := jsonb_set(v_lives, array[v_lv_key], to_jsonb(greatest(1, least(30, p_lives_left))));
  end if;

  v_new_cscore := public.mw_compute_campaign_score(v_times, v_lives);
  v_new_mmr := public.mw_compute_overall_mmr(v_row.pvp_elo, v_new_cscore);

  update public.maze_wars_profiles set
    campaign_best_times = v_times,
    campaign_best_lives = v_lives,
    highest_level_cleared = greatest(highest_level_cleared, p_level),
    campaign_clears = campaign_clears + 1,
    campaign_score = v_new_cscore,
    overall_mmr = v_new_mmr,
    unlocked_assets = jsonb_build_object(
      'prism', coalesce((unlocked_assets->>'prism')::boolean, false)
               or coalesce((p_unlocked_assets->>'prism')::boolean, false),
      'drake', coalesce((unlocked_assets->>'drake')::boolean, false)
               or coalesce((p_unlocked_assets->>'drake')::boolean, false)
    ),
    updated_at = now()
  where id = v_row.id
  returning * into v_row;

  return jsonb_build_object(
    'ok', true,
    'is_new_pb', v_is_pb,
    'mmr_delta', (v_new_mmr - v_old_mmr),
    'profile', public.mw_profile_to_json(v_row)
  );
end;
$$;

-- RPC 3: Fetch Top 50 Leaderboard ('overall' | 'pvp' | 'campaign') — verified SwishFish Username + PIN players ONLY!
create or replace function public.mw_get_leaderboard(
  p_device_secret text default '',
  p_tab text default 'overall'
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_secret text := trim(coalesce(p_device_secret, ''));
  v_tab text := lower(coalesce(p_tab, 'overall'));
  v_rows jsonb;
  v_me public.maze_wars_profiles%rowtype;
  v_my_rank integer := null;
  v_queue_count integer;
begin
  if v_tab = 'pvp' then
    select coalesce(jsonb_agg(item), '[]'::jsonb) into v_rows
    from (
      select jsonb_build_object(
        'rank', row_number() over (order by p.pvp_elo desc, p.pvp_wins desc, p.overall_mmr desc, p.created_at asc),
        'username', p.username,
        'overall_mmr', p.overall_mmr,
        'pvp_elo', p.pvp_elo,
        'campaign_score', p.campaign_score,
        'highest_level_cleared', p.highest_level_cleared,
        'pvp_wins', p.pvp_wins,
        'pvp_losses', p.pvp_losses,
        'pvp_ranked_wins', p.pvp_ranked_wins,
        'ai_ranked_wins', p.ai_ranked_wins,
        'is_me', (p.device_secret = v_secret)
      ) as item
      from public.maze_wars_profiles p
      join public.swishfish_saves s on s.device_secret = p.device_secret
      where s.pin_hash is not null and length(s.pin_hash) > 0
      order by p.pvp_elo desc, p.pvp_wins desc, p.overall_mmr desc, p.created_at asc
      limit 50
    ) t;
  elsif v_tab = 'campaign' then
    select coalesce(jsonb_agg(item), '[]'::jsonb) into v_rows
    from (
      select jsonb_build_object(
        'rank', row_number() over (order by p.campaign_score desc, p.highest_level_cleared desc, p.overall_mmr desc, p.created_at asc),
        'username', p.username,
        'overall_mmr', p.overall_mmr,
        'pvp_elo', p.pvp_elo,
        'campaign_score', p.campaign_score,
        'highest_level_cleared', p.highest_level_cleared,
        'pvp_wins', p.pvp_wins,
        'pvp_losses', p.pvp_losses,
        'pvp_ranked_wins', p.pvp_ranked_wins,
        'ai_ranked_wins', p.ai_ranked_wins,
        'is_me', (p.device_secret = v_secret)
      ) as item
      from public.maze_wars_profiles p
      join public.swishfish_saves s on s.device_secret = p.device_secret
      where s.pin_hash is not null and length(s.pin_hash) > 0
      order by p.campaign_score desc, p.highest_level_cleared desc, p.overall_mmr desc, p.created_at asc
      limit 50
    ) t;
  else
    select coalesce(jsonb_agg(item), '[]'::jsonb) into v_rows
    from (
      select jsonb_build_object(
        'rank', row_number() over (order by p.overall_mmr desc, p.pvp_wins desc, p.campaign_score desc, p.created_at asc),
        'username', p.username,
        'overall_mmr', p.overall_mmr,
        'pvp_elo', p.pvp_elo,
        'campaign_score', p.campaign_score,
        'highest_level_cleared', p.highest_level_cleared,
        'pvp_wins', p.pvp_wins,
        'pvp_losses', p.pvp_losses,
        'pvp_ranked_wins', p.pvp_ranked_wins,
        'ai_ranked_wins', p.ai_ranked_wins,
        'is_me', (p.device_secret = v_secret)
      ) as item
      from public.maze_wars_profiles p
      join public.swishfish_saves s on s.device_secret = p.device_secret
      where s.pin_hash is not null and length(s.pin_hash) > 0
      order by p.overall_mmr desc, p.pvp_wins desc, p.campaign_score desc, p.created_at asc
      limit 50
    ) t;
  end if;

  if length(v_secret) >= 16 then
    select p.* into v_me
    from public.maze_wars_profiles p
    join public.swishfish_saves s on s.device_secret = p.device_secret
    where p.device_secret = v_secret
      and s.pin_hash is not null
      and length(s.pin_hash) > 0
    limit 1;

    if found then
      select r.rk into v_my_rank
      from (
        select
          p.id,
          row_number() over (order by p.overall_mmr desc, p.pvp_wins desc, p.campaign_score desc, p.created_at asc) as rk
        from public.maze_wars_profiles p
        join public.swishfish_saves s on s.device_secret = p.device_secret
        where s.pin_hash is not null and length(s.pin_hash) > 0
      ) r
      where r.id = v_me.id;
    end if;
  end if;

  select count(*) into v_queue_count
  from public.maze_wars_queue
  where last_ping > now() - interval '25 seconds';

  return jsonb_build_object(
    'ok', true,
    'tab', v_tab,
    'entries', v_rows,
    'my_rank', v_my_rank,
    'me', case when v_me.id is not null then public.mw_profile_to_json(v_me) else null end,
    'queue_count', v_queue_count
  );
end;
$$;

-- RPC 4: Public Ranked Matchmaking Poll (matches players of similar MMR with expanding search window + random world!)
create or replace function public.mw_queue_poll(p_device_secret text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_secret text := trim(coalesce(p_device_secret, ''));
  v_me public.maze_wars_profiles%rowtype;
  v_active public.maze_wars_matches%rowtype;
  v_qrow public.maze_wars_queue%rowtype;
  v_opp public.maze_wars_queue%rowtype;
  v_wait_sec numeric;
  v_range integer;
  v_map_idx integer;
  v_seed integer;
  v_match public.maze_wars_matches%rowtype;
  v_queue_count integer;
begin
  if length(v_secret) < 16 then
    return jsonb_build_object('ok', false, 'error', 'Invalid device secret');
  end if;

  -- Clean stale queue entries
  delete from public.maze_wars_queue where last_ping < now() - interval '25 seconds';

  -- Check if we were already matched into an active ranked match in the last 45s!
  select * into v_active
  from public.maze_wars_matches
  where mode = 'ranked'
    and status = 'active'
    and started_at > now() - interval '45 seconds'
    and (p1_secret = v_secret or p2_secret = v_secret)
  order by started_at desc
  limit 1;

  if found then
    delete from public.maze_wars_queue where device_secret = v_secret;
    return jsonb_build_object(
      'ok', true,
      'status', 'matched',
      'my_slot', case when v_active.p1_secret = v_secret then 1 else 2 end,
      'match', public.mw_match_to_json(v_active)
    );
  end if;

  -- Ensure verified profile exists
  perform public.mw_sync_profile(v_secret, '', null);
  select * into v_me from public.maze_wars_profiles where device_secret = v_secret limit 1;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'Create a SwishFish Username + PIN before joining Ranked PvP.');
  end if;

  -- Upsert into queue
  insert into public.maze_wars_queue (device_secret, profile_id, username, overall_mmr, unlocked_assets, joined_at, last_ping)
  values (v_secret, v_me.id, v_me.username, v_me.overall_mmr, v_me.unlocked_assets, now(), now())
  on conflict (device_secret) do update set
    username = v_me.username,
    overall_mmr = v_me.overall_mmr,
    unlocked_assets = v_me.unlocked_assets,
    last_ping = now()
  returning * into v_qrow;

  v_wait_sec := extract(epoch from (now() - v_qrow.joined_at));
  v_range := case
    when v_wait_sec < 10 then 150
    when v_wait_sec < 22 then 350
    else 5000
  end;

  -- Find closest MMR opponent currently searching (locked atomically)
  select * into v_opp
  from public.maze_wars_queue
  where device_secret <> v_secret
    and last_ping > now() - interval '20 seconds'
    and abs(overall_mmr - v_me.overall_mmr) <= greatest(
      v_range,
      case
        when extract(epoch from (now() - joined_at)) < 10 then 150
        when extract(epoch from (now() - joined_at)) < 22 then 350
        else 5000
      end
    )
  order by abs(overall_mmr - v_me.overall_mmr) asc, joined_at asc
  for update skip locked
  limit 1;

  if found then
    delete from public.maze_wars_queue where device_secret in (v_secret, v_opp.device_secret);

    -- Pick a random world (0..9) and deterministic shared seed
    v_map_idx := floor(random() * 10)::integer;
    v_seed := floor(random() * 900000 + 10000)::integer;

    insert into public.maze_wars_matches (
      mode, status, map_index, seed,
      p1_profile_id, p1_secret, p1_name, p1_mmr, p1_unlocks,
      p2_profile_id, p2_secret, p2_name, p2_mmr, p2_unlocks,
      started_at
    )
    values (
      'ranked', 'active', v_map_idx, v_seed,
      v_me.id, v_secret, v_me.username, v_me.overall_mmr, v_me.unlocked_assets,
      v_opp.profile_id, v_opp.device_secret, v_opp.username, v_opp.overall_mmr, v_opp.unlocked_assets,
      now()
    )
    returning * into v_match;

    return jsonb_build_object(
      'ok', true,
      'status', 'matched',
      'my_slot', 1,
      'match', public.mw_match_to_json(v_match)
    );
  end if;

  select count(*) into v_queue_count
  from public.maze_wars_queue
  where last_ping > now() - interval '25 seconds';

  return jsonb_build_object(
    'ok', true,
    'status', 'searching',
    'waiting_sec', round(v_wait_sec)::integer,
    'search_range', v_range,
    'queue_count', v_queue_count
  );
end;
$$;

-- RPC 5: Leave Public Matchmaking Queue
create or replace function public.mw_queue_leave(p_device_secret text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  delete from public.maze_wars_queue where device_secret = trim(coalesce(p_device_secret, ''));
  return jsonb_build_object('ok', true);
end;
$$;

-- RPC 6: Create a Private Friend Match with a 4-letter Room Code & Random World!
create or replace function public.mw_create_friend_room(p_device_secret text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_secret text := trim(coalesce(p_device_secret, ''));
  v_me public.maze_wars_profiles%rowtype;
  v_chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code text;
  v_try integer;
  v_map_idx integer;
  v_seed integer;
  v_match public.maze_wars_matches%rowtype;
begin
  if length(v_secret) < 16 then
    return jsonb_build_object('ok', false, 'error', 'Invalid device secret');
  end if;

  -- Clean expired waiting friend rooms (> 15 mins old)
  update public.maze_wars_matches
  set status = 'cancelled'
  where mode = 'friend' and status = 'waiting' and created_at < now() - interval '15 minutes';

  -- Cancel any older waiting room created by this host
  update public.maze_wars_matches
  set status = 'cancelled'
  where mode = 'friend' and status = 'waiting' and p1_secret = v_secret;

  perform public.mw_sync_profile(v_secret, '', null);
  select * into v_me from public.maze_wars_profiles where device_secret = v_secret limit 1;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'Create a SwishFish Username + PIN before creating a room.');
  end if;

  for v_try in 1..12 loop
    v_code :=
      substr(v_chars, 1 + floor(random() * length(v_chars))::integer, 1) ||
      substr(v_chars, 1 + floor(random() * length(v_chars))::integer, 1) ||
      substr(v_chars, 1 + floor(random() * length(v_chars))::integer, 1) ||
      substr(v_chars, 1 + floor(random() * length(v_chars))::integer, 1);
    exit when not exists (select 1 from public.maze_wars_matches where room_code = v_code);
  end loop;

  v_map_idx := floor(random() * 10)::integer;
  v_seed := floor(random() * 900000 + 10000)::integer;

  insert into public.maze_wars_matches (
    room_code, mode, status, map_index, seed,
    p1_profile_id, p1_secret, p1_name, p1_mmr, p1_unlocks
  )
  values (
    v_code, 'friend', 'waiting', v_map_idx, v_seed,
    v_me.id, v_secret, v_me.username, v_me.overall_mmr, v_me.unlocked_assets
  )
  returning * into v_match;

  return jsonb_build_object(
    'ok', true,
    'room_code', v_code,
    'my_slot', 1,
    'match', public.mw_match_to_json(v_match)
  );
end;
$$;

-- RPC 7: Join a Private Friend Room by 4-letter Room Code
create or replace function public.mw_join_friend_room(
  p_device_secret text,
  p_room_code text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_secret text := trim(coalesce(p_device_secret, ''));
  v_code text := upper(regexp_replace(trim(coalesce(p_room_code, '')), '[^A-Za-z0-9]', '', 'g'));
  v_me public.maze_wars_profiles%rowtype;
  v_match public.maze_wars_matches%rowtype;
begin
  if length(v_secret) < 16 or length(v_code) <> 4 then
    return jsonb_build_object('ok', false, 'error', 'Enter a valid 4-character room code.');
  end if;

  perform public.mw_sync_profile(v_secret, '', null);
  select * into v_me from public.maze_wars_profiles where device_secret = v_secret limit 1;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'Create a SwishFish Username + PIN before joining a room.');
  end if;

  select * into v_match
  from public.maze_wars_matches
  where room_code = v_code
    and mode = 'friend'
    and status = 'waiting'
    and created_at > now() - interval '15 minutes'
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Room "' || v_code || '" not found or expired.');
  end if;

  if v_match.p1_secret = v_secret then
    return jsonb_build_object('ok', false, 'error', 'You created this room! Share the code with a friend.');
  end if;

  update public.maze_wars_matches set
    p2_profile_id = v_me.id,
    p2_secret = v_secret,
    p2_name = v_me.username,
    p2_mmr = v_me.overall_mmr,
    p2_unlocks = v_me.unlocked_assets,
    status = 'active',
    started_at = now()
  where id = v_match.id
  returning * into v_match;

  return jsonb_build_object(
    'ok', true,
    'my_slot', 2,
    'match', public.mw_match_to_json(v_match)
  );
end;
$$;

-- RPC 8: Poll / Cancel a Waiting Friend Room
create or replace function public.mw_poll_friend_room(
  p_device_secret text,
  p_match_id uuid,
  p_cancel boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_secret text := trim(coalesce(p_device_secret, ''));
  v_match public.maze_wars_matches%rowtype;
begin
  select * into v_match
  from public.maze_wars_matches
  where id = p_match_id
    and (p1_secret = v_secret or p2_secret = v_secret)
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Room not found');
  end if;

  if p_cancel and v_match.status = 'waiting' and v_match.p1_secret = v_secret then
    update public.maze_wars_matches set status = 'cancelled' where id = v_match.id;
    return jsonb_build_object('ok', true, 'status', 'cancelled');
  end if;

  return jsonb_build_object(
    'ok', true,
    'status', v_match.status,
    'my_slot', case when v_match.p1_secret = v_secret then 1 else 2 end,
    'match', public.mw_match_to_json(v_match)
  );
end;
$$;

-- RPC 9: Report PvP Match Result (Idempotent + Authoritative Elo & Record vs Ranked Players!)
create or replace function public.mw_report_match_result(
  p_device_secret text,
  p_match_id uuid,
  p_winner_slot integer,
  p_duration_sec numeric default 60
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_secret text := trim(coalesce(p_device_secret, ''));
  v_match public.maze_wars_matches%rowtype;
  v_p1 public.maze_wars_profiles%rowtype;
  v_p2 public.maze_wars_profiles%rowtype;
  v_my_slot integer;
  v_exp1 numeric;
  v_k1 numeric;
  v_k2 numeric;
  v_s1 numeric;
  v_s2 numeric;
  v_d1 integer := 0;
  v_d2 integer := 0;
  v_me public.maze_wars_profiles%rowtype;
begin
  if p_winner_slot not in (1, 2) then
    return jsonb_build_object('ok', false, 'error', 'Invalid winner slot');
  end if;

  select * into v_match
  from public.maze_wars_matches
  where id = p_match_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Match not found');
  end if;

  if v_match.p1_secret = v_secret then
    v_my_slot := 1;
  elsif v_match.p2_secret = v_secret then
    v_my_slot := 2;
  else
    return jsonb_build_object('ok', false, 'error', 'Not a participant');
  end if;

  -- Already finalized by the other client: return stored result idempotently!
  if v_match.status = 'finished' then
    select * into v_me from public.maze_wars_profiles where device_secret = v_secret limit 1;
    return jsonb_build_object(
      'ok', true,
      'already_recorded', true,
      'winner_slot', v_match.winner_slot,
      'my_elo_delta', case when v_my_slot = 1 then v_match.p1_elo_delta else v_match.p2_elo_delta end,
      'profile', public.mw_profile_to_json(v_me)
    );
  end if;

  select * into v_p1 from public.maze_wars_profiles where id = v_match.p1_profile_id for update;
  select * into v_p2 from public.maze_wars_profiles where id = v_match.p2_profile_id for update;

  -- Expected score for P1 using overall_mmr (accounts for opponent's campaign + PvP ranking!)
  v_exp1 := 1.0 / (1.0 + power(10.0, (coalesce(v_p2.overall_mmr, 1000) - coalesce(v_p1.overall_mmr, 1000))::numeric / 400.0));
  v_s1 := case when p_winner_slot = 1 then 1.0 else 0.0 end;
  v_s2 := 1.0 - v_s1;

  -- Higher K-factor during first 5 placement matches; Friend matches use lighter 0.5x rating weight
  v_k1 := case when (v_p1.pvp_wins + v_p1.pvp_losses) < 5 then 44 else 28 end;
  v_k2 := case when (v_p2.pvp_wins + v_p2.pvp_losses) < 5 then 44 else 28 end;
  if v_match.mode = 'friend' then
    v_k1 := v_k1 * 0.5;
    v_k2 := v_k2 * 0.5;
  end if;

  v_d1 := round(v_k1 * (v_s1 - v_exp1))::integer;
  v_d2 := round(v_k2 * (v_s2 - (1.0 - v_exp1)))::integer;

  -- Guarantee winner gains at least +6 and loser loses at least -4 in ranked PvP
  if v_match.mode = 'ranked' then
    if p_winner_slot = 1 then
      v_d1 := greatest(6, v_d1);
      v_d2 := least(-4, v_d2);
    else
      v_d2 := greatest(6, v_d2);
      v_d1 := least(-4, v_d1);
    end if;
  end if;

  -- Update Player 1
  if v_p1.id is not null then
    update public.maze_wars_profiles set
      pvp_elo = greatest(400, pvp_elo + v_d1),
      pvp_wins = pvp_wins + (case when p_winner_slot = 1 then 1 else 0 end),
      pvp_losses = pvp_losses + (case when p_winner_slot = 2 then 1 else 0 end),
      pvp_streak = case when p_winner_slot = 1 then pvp_streak + 1 else 0 end,
      pvp_best_streak = greatest(pvp_best_streak, case when p_winner_slot = 1 then pvp_streak + 1 else 0 end),
      -- Track record against ranked players (opponent >= 1200 MMR or higher ranked than you!)
      pvp_ranked_wins = pvp_ranked_wins + (case when p_winner_slot = 1 and (coalesce(v_p2.overall_mmr, 1000) >= 1200 or coalesce(v_p2.overall_mmr, 1000) >= v_p1.overall_mmr) then 1 else 0 end),
      pvp_ranked_losses = pvp_ranked_losses + (case when p_winner_slot = 2 and (coalesce(v_p2.overall_mmr, 1000) >= 1200 or coalesce(v_p2.overall_mmr, 1000) >= v_p1.overall_mmr) then 1 else 0 end),
      overall_mmr = public.mw_compute_overall_mmr(greatest(400, pvp_elo + v_d1), campaign_score),
      updated_at = now()
    where id = v_p1.id
    returning * into v_p1;
  end if;

  -- Update Player 2
  if v_p2.id is not null then
    update public.maze_wars_profiles set
      pvp_elo = greatest(400, pvp_elo + v_d2),
      pvp_wins = pvp_wins + (case when p_winner_slot = 2 then 1 else 0 end),
      pvp_losses = pvp_losses + (case when p_winner_slot = 1 then 1 else 0 end),
      pvp_streak = case when p_winner_slot = 2 then pvp_streak + 1 else 0 end,
      pvp_best_streak = greatest(pvp_best_streak, case when p_winner_slot = 2 then pvp_streak + 1 else 0 end),
      pvp_ranked_wins = pvp_ranked_wins + (case when p_winner_slot = 2 and (coalesce(v_p1.overall_mmr, 1000) >= 1200 or coalesce(v_p1.overall_mmr, 1000) >= v_p2.overall_mmr) then 1 else 0 end),
      pvp_ranked_losses = pvp_ranked_losses + (case when p_winner_slot = 1 and (coalesce(v_p1.overall_mmr, 1000) >= 1200 or coalesce(v_p1.overall_mmr, 1000) >= v_p2.overall_mmr) then 1 else 0 end),
      overall_mmr = public.mw_compute_overall_mmr(greatest(400, pvp_elo + v_d2), campaign_score),
      updated_at = now()
    where id = v_p2.id
    returning * into v_p2;
  end if;

  update public.maze_wars_matches set
    status = 'finished',
    winner_slot = p_winner_slot,
    p1_elo_delta = v_d1,
    p2_elo_delta = v_d2,
    duration_sec = greatest(1, least(3600, coalesce(p_duration_sec, 60))),
    finished_at = now()
  where id = v_match.id;

  v_me := case when v_my_slot = 1 then v_p1 else v_p2 end;
  return jsonb_build_object(
    'ok', true,
    'already_recorded', false,
    'winner_slot', p_winner_slot,
    'my_elo_delta', case when v_my_slot = 1 then v_d1 else v_d2 end,
    'profile', public.mw_profile_to_json(v_me)
  );
end;
$$;

-- RPC 10: Record Ranked AI Challenger Match Result (always available alongside Public PvP & Friend Rooms!)
create or replace function public.mw_record_ranked_ai_result(
  p_device_secret text,
  p_won boolean,
  p_ai_mmr integer,
  p_map_index integer default 0,
  p_duration_sec numeric default 60
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_secret text := trim(coalesce(p_device_secret, ''));
  v_me public.maze_wars_profiles%rowtype;
  v_exp numeric;
  v_delta integer;
  v_ai_rating integer := greatest(800, least(2200, coalesce(p_ai_mmr, 1000)));
begin
  if length(v_secret) < 16 then
    return jsonb_build_object('ok', false, 'error', 'Invalid device secret');
  end if;

  perform public.mw_sync_profile(v_secret, '', null);
  select * into v_me from public.maze_wars_profiles where device_secret = v_secret for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'Create a SwishFish Username + PIN to record Ranked AI matches.');
  end if;

  v_exp := 1.0 / (1.0 + power(10.0, (v_ai_rating - v_me.overall_mmr)::numeric / 400.0));
  -- Ranked AI uses 20 K-factor (meaningful climb, while beating real humans pays higher!)
  v_delta := round(20.0 * ((case when p_won then 1.0 else 0.0 end) - v_exp))::integer;
  if p_won then
    v_delta := greatest(5, v_delta);
  else
    v_delta := least(-4, v_delta);
  end if;

  update public.maze_wars_profiles set
    pvp_elo = greatest(400, pvp_elo + v_delta),
    ai_ranked_wins = ai_ranked_wins + (case when p_won then 1 else 0 end),
    ai_ranked_losses = ai_ranked_losses + (case when p_won then 0 else 1 end),
    pvp_streak = case when p_won then pvp_streak + 1 else 0 end,
    pvp_best_streak = greatest(pvp_best_streak, case when p_won then pvp_streak + 1 else 0 end),
    overall_mmr = public.mw_compute_overall_mmr(greatest(400, pvp_elo + v_delta), campaign_score),
    updated_at = now()
  where id = v_me.id
  returning * into v_me;

  return jsonb_build_object(
    'ok', true,
    'my_elo_delta', v_delta,
    'profile', public.mw_profile_to_json(v_me)
  );
end;
$$;

grant execute on function public.mw_sync_profile(text, text, jsonb) to anon, authenticated;
grant execute on function public.mw_record_campaign_clear(text, integer, numeric, integer, jsonb) to anon, authenticated;
grant execute on function public.mw_get_leaderboard(text, text) to anon, authenticated;
grant execute on function public.mw_queue_poll(text) to anon, authenticated;
grant execute on function public.mw_queue_leave(text) to anon, authenticated;
grant execute on function public.mw_create_friend_room(text) to anon, authenticated;
grant execute on function public.mw_join_friend_room(text, text) to anon, authenticated;
grant execute on function public.mw_poll_friend_room(text, uuid, boolean) to anon, authenticated;
grant execute on function public.mw_report_match_result(text, uuid, integer, numeric) to anon, authenticated;
grant execute on function public.mw_record_ranked_ai_result(text, boolean, integer, integer, numeric) to anon, authenticated;
