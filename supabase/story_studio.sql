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
