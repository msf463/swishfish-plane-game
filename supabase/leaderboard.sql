-- SwishFish: The Plane Game — Global Leaderboard Schema & Secure RPCs
-- Run this entire script once in your Supabase Dashboard -> SQL Editor.

create extension if not exists pgcrypto;

-- 1. Scores table
create table if not exists public.swishfish_scores (
  id uuid primary key default gen_random_uuid(),
  player_id text not null,
  callsign text not null check (char_length(callsign) between 2 and 16),
  score integer not null check (score > 0 and score <= 5000000),
  clouds integer not null default 0 check (clouds >= 0 and clouds <= 10000),
  character text not null default 'Plane' check (character in ('Plane', 'Balloon', 'Unidentified', 'Pinkie')),
  speed_mode smallint not null default 0 check (speed_mode in (0, 1)),
  control_mode smallint not null default 1 check (control_mode in (0, 1)),
  created_at timestamptz not null default now()
);

create index if not exists idx_swishfish_scores_score on public.swishfish_scores (score desc, created_at asc);
create index if not exists idx_swishfish_scores_clouds on public.swishfish_scores (clouds desc, score desc);
create index if not exists idx_swishfish_scores_created on public.swishfish_scores (created_at desc);
create index if not exists idx_swishfish_scores_player on public.swishfish_scores (player_id, created_at desc);

-- 2. Row Level Security: public read only; all writes must go through the validated RPC below
alter table public.swishfish_scores enable row level security;

drop policy if exists "Public can read swishfish scores" on public.swishfish_scores;
create policy "Public can read swishfish scores"
  on public.swishfish_scores
  for select
  to anon, authenticated
  using (true);

-- 3. Secure Score Submission RPC (rate-limited + sanitized)
create or replace function public.submit_swishfish_score(
  p_player_id text,
  p_callsign text,
  p_score integer,
  p_clouds integer default 0,
  p_character text default 'Plane',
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

  if p_character not in ('Plane', 'Balloon', 'Unidentified', 'Pinkie') then
    raise exception 'Invalid character';
  end if;

  -- Simple rate limit: max 1 submit per player every 8 seconds
  select count(*) into v_recent_count
  from public.swishfish_scores
  where player_id = p_player_id
    and created_at > now() - interval '8 seconds';

  if v_recent_count = 0 then
    insert into public.swishfish_scores (player_id, callsign, score, clouds, character, speed_mode, control_mode)
    values (p_player_id, v_callsign, p_score, p_clouds, p_character, coalesce(p_speed_mode, 0), coalesce(p_control_mode, 1));
  end if;

  -- Keep player's display callsign updated across their best score view
  update public.swishfish_scores
  set callsign = v_callsign
  where player_id = p_player_id
    and callsign <> v_callsign;

  -- Compute player's personal best & all-time rank (1 entry per player)
  with best_per_player as (
    select player_id, max(score) as top_score
    from public.swishfish_scores
    group by player_id
  ),
  ranked as (
    select player_id, top_score, rank() over (order by top_score desc) as rnk
    from best_per_player
  )
  select r.rnk, r.top_score into v_rank, v_best
  from ranked r
  where r.player_id = p_player_id;

  return query select v_rank, v_best;
end;
$$;

grant execute on function public.submit_swishfish_score(text, text, integer, integer, text, smallint, smallint) to anon, authenticated;

-- 4. Leaderboard Query RPC (deduplicated: 1 best entry per player)
create or replace function public.get_swishfish_leaderboard(
  p_scope text default 'all_time',
  p_limit integer default 50
)
returns table (
  rank bigint,
  player_id text,
  callsign text,
  score integer,
  clouds integer,
  character text,
  speed_mode smallint,
  created_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  with scoped as (
    select s.*
    from public.swishfish_scores s
    where case
      when p_scope = 'weekly' then s.created_at >= now() - interval '7 days'
      else true
    end
  ),
  best_per_player as (
    select distinct on (s.player_id)
      s.player_id,
      s.callsign,
      s.score,
      s.clouds,
      s.character,
      s.speed_mode,
      s.created_at
    from scoped s
    order by
      s.player_id,
      case when p_scope = 'clouds' then s.clouds else s.score end desc,
      s.score desc,
      s.created_at asc
  )
  select
    row_number() over (
      order by
        case when p_scope = 'clouds' then b.clouds else b.score end desc,
        b.score desc,
        b.created_at asc
    ) as rank,
    b.player_id,
    b.callsign,
    b.score,
    b.clouds,
    b.character,
    b.speed_mode,
    b.created_at
  from best_per_player b
  order by rank asc
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;

grant execute on function public.get_swishfish_leaderboard(text, integer) to anon, authenticated;
