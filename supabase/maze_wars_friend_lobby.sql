-- SwishFish Maze Wars — Friend Room Live Setup/Tutorial Notices & Two-Player Ready Check (v36)
-- Adds live guest onboarding status (setting_up / tutorial step / joined) and a synchronized
-- two-player Ready Check room before friend matches begin.

alter table public.maze_wars_matches
  add column if not exists guest_status text not null default '',
  add column if not exists guest_name text not null default '',
  add column if not exists guest_step smallint not null default 0,
  add column if not exists guest_ping_at timestamptz,
  add column if not exists p1_ready boolean not null default false,
  add column if not exists p2_ready boolean not null default false,
  add column if not exists p1_item text not null default 'turbo_clock',
  add column if not exists p2_item text not null default 'turbo_clock';

-- Update match JSON serializer with lobby status & ready fields (still never exposes device_secret!)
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
    'guest_status', v_m.guest_status,
    'guest_name', v_m.guest_name,
    'guest_step', v_m.guest_step,
    'guest_ping_at', v_m.guest_ping_at,
    'p1_ready', v_m.p1_ready,
    'p2_ready', v_m.p2_ready,
    'p1_item', v_m.p1_item,
    'p2_item', v_m.p2_item,
    'winner_slot', v_m.winner_slot,
    'p1_elo_delta', v_m.p1_elo_delta,
    'p2_elo_delta', v_m.p2_elo_delta,
    'started_at', v_m.started_at
  );
$$;

-- RPC A: Invited friend pings room immediately upon opening ?room=XXXX (before signup & during tutorial!)
create or replace function public.mw_ping_friend_invite(
  p_room_code text,
  p_status text default 'setting_up',
  p_guest_name text default '',
  p_step smallint default 0
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text := upper(regexp_replace(trim(coalesce(p_room_code, '')), '[^A-Za-z0-9]', '', 'g'));
  v_status text := case
    when p_status in ('setting_up', 'tutorial', 'joined') then p_status
    else 'setting_up'
  end;
  v_name text := left(trim(coalesce(p_guest_name, '')), 24);
  v_step smallint := greatest(0, least(11, coalesce(p_step, 0)));
  v_match public.maze_wars_matches%rowtype;
begin
  if length(v_code) <> 4 then
    return jsonb_build_object('ok', false, 'found', false);
  end if;

  update public.maze_wars_matches
  set
    guest_status = v_status,
    guest_name = case when length(v_name) > 0 then v_name else guest_name end,
    guest_step = case when v_status = 'tutorial' then v_step else guest_step end,
    guest_ping_at = now()
  where room_code = v_code
    and mode = 'friend'
    and status = 'waiting'
    and created_at > now() - interval '25 minutes'
  returning * into v_match;

  if not found then
    return jsonb_build_object('ok', true, 'found', false);
  end if;

  return jsonb_build_object(
    'ok', true,
    'found', true,
    'host_name', v_match.p1_name,
    'map_index', v_match.map_index
  );
end;
$$;

-- RPC B: Join a Private Friend Room -> enters two-player Ready Check room ('ready_check')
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
    and (
      (status = 'waiting' and created_at > now() - interval '25 minutes')
      or (status = 'ready_check' and p2_secret = v_secret)
    )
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
    guest_status = 'joined',
    guest_name = v_me.username,
    guest_ping_at = now(),
    status = 'ready_check',
    p1_ready = false,
    p2_ready = false
  where id = v_match.id
  returning * into v_match;

  return jsonb_build_object(
    'ok', true,
    'my_slot', 2,
    'status', v_match.status,
    'match', public.mw_match_to_json(v_match)
  );
end;
$$;

-- RPC C: Set Ready + Match Power-Up Item in Friend Ready Check Room (auto-activates when BOTH ready!)
create or replace function public.mw_set_friend_ready(
  p_device_secret text,
  p_match_id uuid,
  p_ready boolean default true,
  p_item text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_secret text := trim(coalesce(p_device_secret, ''));
  v_item text := case
    when p_item in ('turbo_clock', 'double_spawn', 'nuke', 'overclock') then p_item
    else null
  end;
  v_match public.maze_wars_matches%rowtype;
  v_slot integer;
begin
  select * into v_match
  from public.maze_wars_matches
  where id = p_match_id
    and mode = 'friend'
    and status in ('waiting', 'ready_check', 'active')
    and (p1_secret = v_secret or p2_secret = v_secret)
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Room not found or already closed.');
  end if;

  v_slot := case when v_match.p1_secret = v_secret then 1 else 2 end;

  if v_match.status = 'active' then
    return jsonb_build_object('ok', true, 'status', 'active', 'my_slot', v_slot, 'match', public.mw_match_to_json(v_match));
  end if;

  if v_slot = 1 then
    update public.maze_wars_matches set
      p1_ready = case when v_match.status = 'ready_check' then coalesce(p_ready, false) else false end,
      p1_item = coalesce(v_item, p1_item)
    where id = v_match.id
    returning * into v_match;
  else
    update public.maze_wars_matches set
      p2_ready = coalesce(p_ready, false),
      p2_item = coalesce(v_item, p2_item)
    where id = v_match.id
    returning * into v_match;
  end if;

  -- Activate match atomically the instant BOTH players are ready!
  if v_match.status = 'ready_check' and v_match.p1_ready and v_match.p2_ready then
    update public.maze_wars_matches set
      status = 'active',
      started_at = now()
    where id = v_match.id
    returning * into v_match;
  end if;

  return jsonb_build_object(
    'ok', true,
    'status', v_match.status,
    'my_slot', v_slot,
    'match', public.mw_match_to_json(v_match)
  );
end;
$$;

-- RPC D: Poll / Cancel a Friend Room (works in both 'waiting' and 'ready_check' for both players)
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

  if p_cancel and v_match.status in ('waiting', 'ready_check') then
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

grant execute on function public.mw_ping_friend_invite(text, text, text, smallint) to anon, authenticated;
grant execute on function public.mw_join_friend_room(text, text) to anon, authenticated;
grant execute on function public.mw_set_friend_ready(text, uuid, boolean, text) to anon, authenticated;
grant execute on function public.mw_poll_friend_room(text, uuid, boolean) to anon, authenticated;
