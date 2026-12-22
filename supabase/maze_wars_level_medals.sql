-- SwishFish Maze Wars — Discrete Quantitative Level Medals (Bronze/Silver/Gold/Platinum)
-- & Anti-Double-Count Campaign MMR Migration
--
-- Grading formula per level (1..10):
--   Target Par Time: par_sec = 65 + level * 10 (World 1 = 75s .. World 10 = 165s)
--   1) Speed Rating (15..70 pts):
--      <= par_sec gives full 70 pts; scales linearly down to 15 pts at 2.2x par_sec
--   2) Defense Rating (6..30 pts):
--      0 lives lost (Flawless) = 30 pts
--      1-2 lives lost = 24 pts
--      3-5 lives lost = 18 pts
--      6-9 lives lost = 12 pts
--      10+ lives lost = 6 pts
--   Total Mastery Rating (0..100 pts) -> Discrete Medal & MMR per level:
--      Platinum (94-100 pts): +50 MMR
--      Gold     (80-93 pts):  +35 MMR
--      Silver   (65-79 pts):  +20 MMR
--      Bronze   (< 65 pts):   +10 MMR
--
-- Anti-Double-Count Guarantee:
--   Each level (1..10) stores ONLY its single highest medal MMR in campaign_best_medals.
--   campaign_score = SUM(best_medal_mmr across levels 1..10) (max 500 MMR).
--   overall_mmr = pvp_elo + campaign_score.
--   Replaying a level for the same or lower medal adds +0 MMR; upgrading a medal adds
--   ONLY the incremental difference (e.g., Silver +20 -> Gold +35 adds +15 MMR).

alter table public.maze_wars_profiles
  add column if not exists campaign_best_medals jsonb not null default '{}'::jsonb;

create or replace function public.mw_grade_level_clear(
  p_level integer,
  p_duration_sec numeric,
  p_lives_lost integer default null,
  p_lives_left integer default 20
)
returns jsonb
language plpgsql
immutable
as $$
declare
  v_lv integer := greatest(1, least(10, coalesce(p_level, 1)));
  v_time numeric := greatest(8.0, least(1800.0, coalesce(p_duration_sec, 120.0)));
  v_par numeric := 65 + (v_lv * 10);
  v_speed_eff numeric;
  v_speed_pts integer;
  v_def_pts integer;
  v_rating integer;
  v_tier text;
  v_mmr integer;
  v_lost integer;
begin
  v_speed_eff := least(1.0, greatest(0.22, (v_par * 2.2 - v_time) / (v_par * 1.2)));
  v_speed_pts := round(70.0 * v_speed_eff)::integer;

  if p_lives_lost is not null then
    v_lost := greatest(0, least(30, p_lives_lost));
    if v_lost = 0 then
      v_def_pts := 30;
    elsif v_lost <= 2 then
      v_def_pts := 24;
    elsif v_lost <= 5 then
      v_def_pts := 18;
    elsif v_lost <= 9 then
      v_def_pts := 12;
    else
      v_def_pts := 6;
    end if;
  else
    -- Legacy backfill fallback when only lives_left was recorded
    v_def_pts := round(30.0 * least(1.0, greatest(0.2, coalesce(p_lives_left, 1)::numeric / 20.0)))::integer;
  end if;

  v_rating := greatest(20, least(100, v_speed_pts + v_def_pts));

  if v_rating >= 94 then
    v_tier := 'platinum';
    v_mmr := 50;
  elsif v_rating >= 80 then
    v_tier := 'gold';
    v_mmr := 35;
  elsif v_rating >= 65 then
    v_tier := 'silver';
    v_mmr := 20;
  else
    v_tier := 'bronze';
    v_mmr := 10;
  end if;

  return jsonb_build_object(
    'tier', v_tier,
    'rating', v_rating,
    'mmr', v_mmr,
    'speed_pts', v_speed_pts,
    'defense_pts', v_def_pts,
    'par_sec', v_par
  );
end;
$$;

create or replace function public.mw_compute_campaign_score(
  p_best_times jsonb,
  p_best_lives jsonb,
  p_best_medals jsonb
)
returns integer
language plpgsql
immutable
as $$
declare
  v_lv integer;
  v_key text;
  v_total integer := 0;
  v_grade jsonb;
  v_time numeric;
  v_lives integer;
begin
  for v_lv in 1..10 loop
    v_key := v_lv::text;
    if p_best_medals is not null and (p_best_medals ? v_key) then
      v_total := v_total + greatest(0, least(50, coalesce((p_best_medals->v_key->>'mmr')::integer, 0)));
    elsif p_best_times is not null and (p_best_times ? v_key) then
      v_time := greatest(8.0, coalesce((p_best_times->>v_key)::numeric, 300.0));
      v_lives := greatest(1, least(30, coalesce((p_best_lives->>v_key)::integer, 1)));
      v_grade := public.mw_grade_level_clear(v_lv, v_time, null, v_lives);
      v_total := v_total + coalesce((v_grade->>'mmr')::integer, 10);
    end if;
  end loop;
  return greatest(0, least(500, v_total));
end;
$$;

-- Backwards-compatible 2-arg overload
create or replace function public.mw_compute_campaign_score(
  p_best_times jsonb,
  p_best_lives jsonb
)
returns integer
language sql
immutable
as $$
  select public.mw_compute_campaign_score(p_best_times, p_best_lives, null::jsonb);
$$;

-- Unified Overall MMR = PvP Elo + Campaign Medal MMR (1:1 exact, max +500 from all 10 Platinum medals)
create or replace function public.mw_compute_overall_mmr(
  p_pvp_elo integer,
  p_campaign_score integer
)
returns integer
language sql
immutable
as $$
  select greatest(100, coalesce(p_pvp_elo, 1000) + coalesce(p_campaign_score, 0));
$$;

-- Include campaign_best_medals in profile JSON payload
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
    'campaign_best_medals', coalesce(v_row.campaign_best_medals, '{}'::jsonb),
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

-- Drop old 5-arg signature cleanly if it exists before creating 6-arg version with default p_lives_lost
drop function if exists public.mw_record_campaign_clear(text, integer, numeric, integer, jsonb);

create or replace function public.mw_record_campaign_clear(
  p_device_secret text,
  p_level integer,
  p_duration_sec numeric,
  p_lives_left integer,
  p_unlocked_assets jsonb default null,
  p_lives_lost integer default null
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
  v_medals jsonb;
  v_prev_lives integer;
  v_prev_medal jsonb;
  v_prev_tier text := null;
  v_prev_mmr integer := 0;
  v_prev_rating integer := 0;
  v_run_grade jsonb;
  v_run_mmr integer;
  v_run_rating integer;
  v_medal_upgraded boolean := false;
  v_is_pb boolean := false;
  v_old_mmr integer;
  v_new_cscore integer;
  v_new_mmr integer;
  v_dur numeric := greatest(8.0, least(1800.0, coalesce(p_duration_sec, 120.0)));
  v_lv_key text := p_level::text;
  v_best_medal jsonb;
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
  v_medals := coalesce(v_row.campaign_best_medals, '{}'::jsonb);

  -- Compute discrete medal grade for THIS run
  v_run_grade := public.mw_grade_level_clear(p_level, v_dur, p_lives_lost, p_lives_left);
  v_run_mmr := coalesce((v_run_grade->>'mmr')::integer, 10);
  v_run_rating := coalesce((v_run_grade->>'rating')::integer, 20);

  -- Check existing best medal for this level (prevent double-counting!)
  if v_medals ? v_lv_key then
    v_prev_medal := v_medals -> v_lv_key;
  elsif v_times ? v_lv_key then
    v_prev_medal := public.mw_grade_level_clear(
      p_level,
      (v_times->>v_lv_key)::numeric,
      null,
      coalesce((v_lives->>v_lv_key)::integer, 1)
    );
    v_medals := jsonb_set(v_medals, array[v_lv_key], v_prev_medal);
  else
    v_prev_medal := null;
  end if;

  if v_prev_medal is not null then
    v_prev_tier := v_prev_medal->>'tier';
    v_prev_mmr := coalesce((v_prev_medal->>'mmr')::integer, 0);
    v_prev_rating := coalesce((v_prev_medal->>'rating')::integer, 0);
  end if;

  if not (v_times ? v_lv_key) or v_dur < (v_times->>v_lv_key)::numeric then
    v_times := jsonb_set(v_times, array[v_lv_key], to_jsonb(round(v_dur, 1)));
    v_is_pb := true;
  end if;

  v_prev_lives := coalesce((v_lives->>v_lv_key)::integer, 0);
  if p_lives_left > v_prev_lives then
    v_lives := jsonb_set(v_lives, array[v_lv_key], to_jsonb(greatest(1, least(30, p_lives_left))));
  end if;

  -- Strictly keep the highest medal MMR (and highest rating within same tier) — NEVER double-count!
  if v_prev_medal is null or v_run_mmr > v_prev_mmr or (v_run_mmr = v_prev_mmr and v_run_rating > v_prev_rating) then
    if v_run_mmr > v_prev_mmr then
      v_medal_upgraded := true;
    end if;
    v_best_medal := v_run_grade || jsonb_build_object(
      'best_time', round(v_dur, 1),
      'lives_lost', coalesce(p_lives_lost, greatest(0, 20 - p_lives_left))
    );
    v_medals := jsonb_set(v_medals, array[v_lv_key], v_best_medal);
  else
    v_best_medal := v_prev_medal;
  end if;

  v_new_cscore := public.mw_compute_campaign_score(v_times, v_lives, v_medals);
  v_new_mmr := public.mw_compute_overall_mmr(v_row.pvp_elo, v_new_cscore);

  update public.maze_wars_profiles set
    campaign_best_times = v_times,
    campaign_best_lives = v_lives,
    campaign_best_medals = v_medals,
    highest_level_cleared = greatest(highest_level_cleared, p_level),
    campaign_clears = campaign_clears + 1,
    campaign_score = v_new_cscore,
    overall_mmr = v_new_mmr,
    unlocked_assets = jsonb_build_object(
      'prism', coalesce((unlocked_assets->>'prism')::boolean, false)
               or coalesce((p_unlocked_assets->>'prism')::boolean, false),
      'drake', coalesce((unlocked_assets->>'drake')::boolean, false)
               or coalesce((p_unlocked_assets->>'drake')::boolean, false),
      'freeze', coalesce((unlocked_assets->>'freeze')::boolean, false)
               or coalesce((p_unlocked_assets->>'freeze')::boolean, false)
    ),
    updated_at = now()
  where id = v_row.id
  returning * into v_row;

  return jsonb_build_object(
    'ok', true,
    'is_new_pb', v_is_pb,
    'medal_upgraded', v_medal_upgraded,
    'prev_tier', v_prev_tier,
    'run_medal', v_run_grade,
    'best_medal', v_best_medal,
    'mmr_delta', (v_new_mmr - v_old_mmr),
    'profile', public.mw_profile_to_json(v_row)
  );
end;
$$;

grant execute on function public.mw_record_campaign_clear(text, integer, numeric, integer, jsonb, integer) to anon, authenticated;

-- Backfill existing profiles cleanly from their saved campaign_best_times & campaign_best_lives
do $$
declare
  r record;
  v_lv integer;
  v_key text;
  v_medals jsonb;
  v_grade jsonb;
  v_cscore integer;
  v_mmr integer;
begin
  for r in select * from public.maze_wars_profiles loop
    v_medals := coalesce(r.campaign_best_medals, '{}'::jsonb);
    for v_lv in 1..10 loop
      v_key := v_lv::text;
      if not (v_medals ? v_key) and (r.campaign_best_times ? v_key) then
        v_grade := public.mw_grade_level_clear(
          v_lv,
          (r.campaign_best_times->>v_key)::numeric,
          null,
          coalesce((r.campaign_best_lives->>v_key)::integer, 1)
        );
        v_medals := jsonb_set(
          v_medals,
          array[v_key],
          v_grade || jsonb_build_object('best_time', (r.campaign_best_times->>v_key)::numeric)
        );
      end if;
    end loop;
    v_cscore := public.mw_compute_campaign_score(r.campaign_best_times, r.campaign_best_lives, v_medals);
    v_mmr := public.mw_compute_overall_mmr(r.pvp_elo, v_cscore);
    update public.maze_wars_profiles
    set campaign_best_medals = v_medals,
        campaign_score = v_cscore,
        overall_mmr = v_mmr,
        updated_at = now()
    where id = r.id;
  end loop;
end $$;
