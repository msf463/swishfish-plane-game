-- SwishFish Adventures — Live Book Studio & Storyboard Manager Backend
-- Runs inside the existing SwishFish Supabase project (kwnoveidckgcykfugmrn)
-- Reuses swishfish_admin_sessions & sf_admin_login / sf_admin_verify_session from admin.sql

create extension if not exists pgcrypto with schema extensions;

-- 1. Story Pages Table (public read, admin-RPC write only)
create table if not exists public.swishfish_story_pages (
  id text primary key,
  book smallint not null check (book between 1 and 7),
  book_title text not null,
  chapter smallint not null check (chapter between 1 and 3),
  series_chapter smallint not null check (series_chapter between 1 and 21),
  chapter_title text not null,
  page smallint not null check (page between 1 and 7),
  global_page integer not null unique check (global_page between 1 and 147),
  narrative_text text not null default '',
  outline_illustration text not null default '',
  visual_prompt text not null default '',
  refs jsonb not null default '[]'::jsonb,
  image_path text not null default '',
  versions jsonb not null default '[]'::jsonb,
  status text not null default 'needs_art' check (status in ('needs_art', 'rough_draft', 'refining', 'locked')),
  notes text not null default '',
  updated_at timestamptz not null default now()
);

create index if not exists idx_sf_story_pages_order
  on public.swishfish_story_pages (global_page);

alter table public.swishfish_story_pages enable row level security;

drop policy if exists "Public read story pages" on public.swishfish_story_pages;
create policy "Public read story pages"
  on public.swishfish_story_pages
  for select
  to anon, authenticated
  using (true);

grant select on public.swishfish_story_pages to anon, authenticated;

-- 2. Pure Read-Only Admin Token Check (safe for Storage RLS policies)
create or replace function public.sf_admin_is_valid_token(p_session_token text)
returns boolean
language sql
stable
security definer
set search_path = public, extensions
as $$
  select
    length(trim(coalesce(p_session_token, ''))) between 32 and 128
    and exists (
      select 1
      from public.swishfish_admin_sessions s
      where s.token_hash = encode(
        extensions.digest(convert_to(trim(p_session_token), 'utf8'), 'sha256'),
        'hex'
      )
      and s.expires_at > now()
    );
$$;

grant execute on function public.sf_admin_is_valid_token(text) to anon, authenticated;

-- 3. RPC: Verify current admin session token for Story Studio UI
create or replace function public.sf_story_verify_session(p_session_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if public.sf_admin_verify_session(p_session_token) then
    return jsonb_build_object('ok', true);
  end if;
  return jsonb_build_object('ok', false);
end;
$$;

grant execute on function public.sf_story_verify_session(text) to anon, authenticated;

-- 4. RPC: Update a single story page (text, prompt, notes, status, refs, active image/versions)
create or replace function public.sf_story_update_page(
  p_session_token text,
  p_page_id text,
  p_patch jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_row public.swishfish_story_pages%rowtype;
  v_status text;
begin
  if not public.sf_admin_verify_session(p_session_token) then
    return jsonb_build_object('ok', false, 'error', 'Admin sign-in required to save changes.');
  end if;

  if p_patch ? 'status' then
    v_status := p_patch ->> 'status';
    if v_status not in ('needs_art', 'rough_draft', 'refining', 'locked') then
      return jsonb_build_object('ok', false, 'error', 'Invalid status value.');
    end if;
  end if;

  update public.swishfish_story_pages
  set
    narrative_text = case when p_patch ? 'narrative_text' then coalesce(p_patch ->> 'narrative_text', '') else narrative_text end,
    visual_prompt  = case when p_patch ? 'visual_prompt'  then coalesce(p_patch ->> 'visual_prompt', '')  else visual_prompt end,
    notes          = case when p_patch ? 'notes'          then coalesce(p_patch ->> 'notes', '')          else notes end,
    status         = case when p_patch ? 'status'         then coalesce(p_patch ->> 'status', status)     else status end,
    refs           = case when p_patch ? 'refs' and jsonb_typeof(p_patch -> 'refs') = 'array' then p_patch -> 'refs' else refs end,
    image_path     = case when p_patch ? 'image_path'     then coalesce(p_patch ->> 'image_path', '')     else image_path end,
    versions       = case when p_patch ? 'versions' and jsonb_typeof(p_patch -> 'versions') = 'array' then p_patch -> 'versions' else versions end,
    updated_at     = now()
  where id = p_page_id
  returning * into v_row;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Page not found: ' || coalesce(p_page_id, ''));
  end if;

  return jsonb_build_object('ok', true, 'page', to_jsonb(v_row));
end;
$$;

grant execute on function public.sf_story_update_page(text, text, jsonb) to anon, authenticated;

-- 5. Supabase Storage Bucket for Drag-and-Drop Version Uploads
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'story-assets',
  'story-assets',
  true,
  15728640,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public read story-assets" on storage.objects;
create policy "Public read story-assets"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'story-assets');

drop policy if exists "Admin upload story-assets" on storage.objects;
create policy "Admin upload story-assets"
  on storage.objects
  for insert
  to anon, authenticated
  with check (
    bucket_id = 'story-assets'
    and public.sf_admin_is_valid_token(
      coalesce((current_setting('request.headers', true)::json ->> 'x-admin-token'), '')
    )
  );

drop policy if exists "Admin update story-assets" on storage.objects;
create policy "Admin update story-assets"
  on storage.objects
  for update
  to anon, authenticated
  using (
    bucket_id = 'story-assets'
    and public.sf_admin_is_valid_token(
      coalesce((current_setting('request.headers', true)::json ->> 'x-admin-token'), '')
    )
  )
  with check (
    bucket_id = 'story-assets'
    and public.sf_admin_is_valid_token(
      coalesce((current_setting('request.headers', true)::json ->> 'x-admin-token'), '')
    )
  );

-- 6. Allow atomic global_page reordering (+1000 temp shift inside transaction)
alter table public.swishfish_story_pages
  drop constraint if exists swishfish_story_pages_global_page_check;

alter table public.swishfish_story_pages
  add constraint swishfish_story_pages_global_page_check
  check (global_page >= 1);

-- 7. RPC: Atomically reorder all 147 pages & recalculate book/chapter/page slots
create or replace function public.sf_story_reorder_pages(
  p_session_token text,
  p_ordered_ids text[]
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_total integer;
  v_distinct integer;
  v_matched integer;
begin
  if not public.sf_admin_verify_session(p_session_token) then
    return jsonb_build_object('ok', false, 'error', 'Admin sign-in required to reorder pages.');
  end if;

  select count(*) into v_total from public.swishfish_story_pages;
  if p_ordered_ids is null or array_length(p_ordered_ids, 1) is distinct from v_total then
    return jsonb_build_object('ok', false, 'error', 'Ordered IDs list must include all ' || v_total || ' pages.');
  end if;

  select count(distinct x) into v_distinct from unnest(p_ordered_ids) as x;
  if v_distinct <> v_total then
    return jsonb_build_object('ok', false, 'error', 'Ordered IDs list contains duplicate page IDs.');
  end if;

  select count(*) into v_matched
  from public.swishfish_story_pages
  where id = any(p_ordered_ids);
  if v_matched <> v_total then
    return jsonb_build_object('ok', false, 'error', 'Ordered IDs list contains unknown page IDs.');
  end if;

  -- Snapshot canonical book & chapter titles by slot before updating
  create temp table if not exists _sf_slot_books (book smallint primary key, book_title text) on commit drop;
  create temp table if not exists _sf_slot_chaps (series_chapter smallint primary key, chapter_title text) on commit drop;
  truncate _sf_slot_books, _sf_slot_chaps;

  insert into _sf_slot_books (book, book_title)
  select distinct on (book) book, book_title
  from public.swishfish_story_pages
  order by book, global_page;

  insert into _sf_slot_chaps (series_chapter, chapter_title)
  select distinct on (series_chapter) series_chapter, chapter_title
  from public.swishfish_story_pages
  order by series_chapter, global_page;

  -- Shift unique global_page temporarily to avoid collisions
  update public.swishfish_story_pages
  set global_page = global_page + 10000;

  -- Assign final 1..147 global_page and matching book/chapter/page slots
  with ordered as (
    select
      uid as id,
      ord::integer as new_gp,
      (((ord::integer - 1) / 21) + 1)::smallint as new_book,
      ((((ord::integer - 1) % 21) / 7) + 1)::smallint as new_chap,
      (((ord::integer - 1) / 7) + 1)::smallint as new_series_chap,
      (((ord::integer - 1) % 7) + 1)::smallint as new_page
    from unnest(p_ordered_ids) with ordinality as u(uid, ord)
  )
  update public.swishfish_story_pages p
  set
    global_page = o.new_gp,
    book = o.new_book,
    book_title = coalesce(sb.book_title, p.book_title),
    chapter = o.new_chap,
    series_chapter = o.new_series_chap,
    chapter_title = coalesce(sc.chapter_title, p.chapter_title),
    page = o.new_page,
    updated_at = now()
  from ordered o
  left join _sf_slot_books sb on sb.book = o.new_book
  left join _sf_slot_chaps sc on sc.series_chapter = o.new_series_chap
  where p.id = o.id;

  return jsonb_build_object('ok', true, 'count', v_total);
end;
$$;

grant execute on function public.sf_story_reorder_pages(text, text[]) to anon, authenticated;
