-- SwishFish Maze Wars — Live Published Custom Maps Backend
-- Enables 1-tap "Publish Live" from /towerdefense/editor.html using existing SwishFish Admin Auth!

create table if not exists public.maze_wars_maps (
  level smallint primary key check (level between 1 and 10),
  name text not null,
  biome text not null,
  challenge text not null default '',
  tagline text not null default '',
  tip text not null default '',
  ai jsonb not null default '{}'::jsonb,
  layout jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.maze_wars_maps enable row level security;

-- Public read-only RPC so every player automatically receives live published maps
create or replace function public.mw_get_published_maps()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_maps jsonb;
begin
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'level', m.level,
        'name', m.name,
        'biome', m.biome,
        'challenge', m.challenge,
        'tagline', m.tagline,
        'tip', m.tip,
        'ai', m.ai,
        'layout', m.layout,
        'updated_at', m.updated_at
      )
      order by m.level asc
    ),
    '[]'::jsonb
  )
  into v_maps
  from public.maze_wars_maps m;

  return jsonb_build_object('ok', true, 'maps', v_maps);
end;
$$;

-- Admin-verified Publish RPC (accepts 1 or more map objects in p_maps jsonb array)
create or replace function public.mw_publish_maps(
  p_session_token text,
  p_maps jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item jsonb;
  v_level integer;
  v_name text;
  v_biome text;
  v_layout jsonb;
  v_row text;
  v_published integer[] := '{}';
begin
  if not public.sf_admin_verify_session(p_session_token) then
    return jsonb_build_object('ok', false, 'error', 'Admin session invalid or expired. Please sign in.');
  end if;

  if p_maps is null or jsonb_typeof(p_maps) <> 'array' or jsonb_array_length(p_maps) = 0 then
    return jsonb_build_object('ok', false, 'error', 'No maps provided to publish.');
  end if;

  for v_item in select * from jsonb_array_elements(p_maps)
  loop
    v_level := coalesce((v_item->>'level')::integer, 0);
    if v_level < 1 or v_level > 10 then
      return jsonb_build_object('ok', false, 'error', 'Invalid level number (must be 1..10).');
    end if;

    v_name := left(trim(coalesce(v_item->>'name', '')), 32);
    if char_length(v_name) = 0 then
      v_name := 'World ' || v_level::text;
    end if;

    v_biome := coalesce(v_item->>'biome', 'cave');
    if v_biome not in ('cave', 'jungle', 'mine', 'canyon', 'ice_cave', 'grotto', 'ruins', 'moa_grotto', 'sky_fortress', 'caldera') then
      v_biome := 'cave';
    end if;

    v_layout := v_item->'layout';
    if v_layout is null or jsonb_typeof(v_layout) <> 'array' or jsonb_array_length(v_layout) <> 13 then
      return jsonb_build_object('ok', false, 'error', 'Map ' || v_level::text || ' layout must have exactly 13 rows.');
    end if;

    for v_row in select jsonb_array_elements_text(v_layout)
    loop
      if char_length(v_row) <> 9 then
        return jsonb_build_object('ok', false, 'error', 'Map ' || v_level::text || ' rows must each be 9 tiles wide.');
      end if;
    end loop;

    insert into public.maze_wars_maps (level, name, biome, challenge, tagline, tip, ai, layout, updated_at)
    values (
      v_level::smallint,
      v_name,
      v_biome,
      left(coalesce(v_item->>'challenge', ''), 160),
      left(coalesce(v_item->>'tagline', ''), 160),
      left(coalesce(v_item->>'tip', ''), 240),
      coalesce(v_item->'ai', '{}'::jsonb),
      v_layout,
      now()
    )
    on conflict (level) do update set
      name = excluded.name,
      biome = excluded.biome,
      challenge = excluded.challenge,
      tagline = excluded.tagline,
      tip = excluded.tip,
      ai = excluded.ai,
      layout = excluded.layout,
      updated_at = now();

    v_published := array_append(v_published, v_level);
  end loop;

  return jsonb_build_object(
    'ok', true,
    'published_levels', to_jsonb(v_published),
    'updated_at', now()
  );
end;
$$;

-- Admin-verified Revert RPC (deletes published override for 1 level, or all levels if p_level is null)
create or replace function public.mw_unpublish_map(
  p_session_token text,
  p_level smallint default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.sf_admin_verify_session(p_session_token) then
    return jsonb_build_object('ok', false, 'error', 'Admin session invalid or expired.');
  end if;

  if p_level is null then
    delete from public.maze_wars_maps;
  else
    delete from public.maze_wars_maps where level = p_level;
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function public.mw_get_published_maps() to anon, authenticated;
grant execute on function public.mw_publish_maps(text, jsonb) to anon, authenticated;
grant execute on function public.mw_unpublish_map(text, smallint) to anon, authenticated;
