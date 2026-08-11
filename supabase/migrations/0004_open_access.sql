-- =============================================================================
-- lissy - open access
--
-- Run this after 0001 and 0002. It replaces the whole login model with
-- "pick who you are at the start", which is what this site actually wants to
-- be: an unlisted link shared between exactly two people.
--
-- What changes:
--   * profiles no longer hang off auth.users, so there are no accounts at all
--   * row level security is switched off and the anon role is granted
--     everything, because there is no signed-in user to key policies on
--   * storage buckets become public
--   * the two profiles are created outright
--
-- Be aware of what that means in practice: anyone who has the project URL and
-- the anon key (which ships inside the site's JavaScript, as it must) can read
-- and write every table. The privacy of this site is the secrecy of its link.
-- That is a deliberate choice for what this is.
--
-- Safe to run more than once.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. rewrite the one function that referenced auth.uid()
--    (done first, so is_member() can be dropped below without a dependency)
-- -----------------------------------------------------------------------------

create or replace function public.todays_question(p_day date)
returns public.questions
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  q public.questions;
begin
  select * into q from public.questions where asked_on = p_day;
  if found then
    return q;
  end if;

  update public.questions
     set status = 'asked', asked_on = p_day
   where id = (
     select id from public.questions
      where status = 'queued' and asked_on is null
      order by created_at
      limit 1
      for update skip locked
   )
  returning * into q;

  -- Nothing left in the queue: the UI shows an "add one" empty state.
  return q;
exception
  when unique_violation then
    select * into q from public.questions where asked_on = p_day;
    return q;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. remove the policies, then the helpers they depended on
-- -----------------------------------------------------------------------------

do $$
declare
  r record;
begin
  for r in
    select tablename, policyname
      from pg_policies
     where schemaname = 'public'
       and tablename in (
         'profiles', 'space_settings', 'profile_locations', 'meetings',
         'future_items', 'messages', 'memories', 'memory_images',
         'daily_notes', 'questions', 'question_answers', 'statuses',
         'voice_notes'
       )
  loop
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
  end loop;
end;
$$;

drop function if exists public.is_member();
drop function if exists public.my_role();
drop function if exists public.bootstrap_profile(text, text, text, text, text, integer);

-- -----------------------------------------------------------------------------
-- 3. row level security off
-- -----------------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles', 'space_settings', 'profile_locations', 'meetings',
    'future_items', 'messages', 'memories', 'memory_images',
    'daily_notes', 'questions', 'question_answers', 'statuses', 'voice_notes'
  ]
  loop
    execute format('alter table public.%I disable row level security', t);
  end loop;
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. the anon role is now the only role, so give it everything
--    (0001 explicitly revoked these; this puts them back)
-- -----------------------------------------------------------------------------

grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on
  public.profiles, public.space_settings, public.profile_locations,
  public.meetings, public.future_items, public.messages,
  public.memories, public.memory_images, public.daily_notes,
  public.questions, public.question_answers, public.statuses,
  public.voice_notes
  to anon, authenticated;

grant select on public.memory_months to anon, authenticated;

grant execute on function public.random_message(uuid[]) to anon, authenticated;
grant execute on function public.todays_question(date) to anon, authenticated;
grant execute on function public.space_counts() to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 5. profiles stand on their own now
-- -----------------------------------------------------------------------------

alter table public.profiles drop constraint if exists profiles_id_fkey;
alter table public.profiles alter column id set default gen_random_uuid();

-- This guarded against someone granting themselves the owner role from the
-- browser. There is no "themselves" any more.
drop trigger if exists profiles_guard_role on public.profiles;
drop function if exists public.guard_profile_role();

-- -----------------------------------------------------------------------------
-- 6. the two of you
--
-- Edit the names, timezones and colours here if you like, or just change them
-- from inside the site afterwards - the avatar in the header opens the editor.
-- -----------------------------------------------------------------------------

insert into public.profiles (role, display_name, nickname, timezone, hue)
select 'owner', 'Zu', 'zu', 'UTC', 32
where not exists (select 1 from public.profiles where role = 'owner');

insert into public.profiles (role, display_name, nickname, timezone, hue)
select 'partner', 'Eliece', 'Lissy', 'UTC', 270
where not exists (select 1 from public.profiles where role = 'partner');

-- -----------------------------------------------------------------------------
-- 7. storage: public buckets, open writes
--
-- Creates them outright rather than only flipping them public, so this file
-- works whether or not 0002_storage.sql was ever run.
-- -----------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('memory-images', 'memory-images', true, 8388608,
   array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif']),
  ('message-images', 'message-images', true, 8388608,
   array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif']),
  ('voice-notes', 'voice-notes', true, 8388608,
   array['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/aac', 'audio/wav'])
on conflict (id) do update
  set public             = true,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

do $$
declare
  r record;
begin
  for r in
    select policyname from pg_policies
     where schemaname = 'storage' and tablename = 'objects'
       and policyname like 'lissy_%'
  loop
    execute format('drop policy if exists %I on storage.objects', r.policyname);
  end loop;
end;
$$;

-- Reads do not need a policy once the bucket is public, but writes still do.
create policy lissy_open_insert on storage.objects
  for insert to anon, authenticated
  with check (bucket_id in ('memory-images', 'message-images', 'voice-notes'));

create policy lissy_open_update on storage.objects
  for update to anon, authenticated
  using (bucket_id in ('memory-images', 'message-images', 'voice-notes'))
  with check (bucket_id in ('memory-images', 'message-images', 'voice-notes'));

create policy lissy_open_delete on storage.objects
  for delete to anon, authenticated
  using (bucket_id in ('memory-images', 'message-images', 'voice-notes'));

create policy lissy_open_select on storage.objects
  for select to anon, authenticated
  using (bucket_id in ('memory-images', 'message-images', 'voice-notes'));
