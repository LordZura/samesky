-- =============================================================================
-- lissy - storage
--
-- Three private buckets. Nothing is publicly readable; the app hands out
-- short-lived signed URLs from the server (see src/lib/storage.ts).
--
-- Object paths are always `<owner profile id>/<random>.<ext>`, which is what
-- lets the policies below decide ownership from the path itself rather than
-- from a lookup table that could drift out of sync.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('memory-images', 'memory-images', false, 8388608,
   array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif']),
  ('message-images', 'message-images', false, 8388608,
   array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif']),
  ('voice-notes', 'voice-notes', false, 8388608,
   array['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/aac', 'audio/wav'])
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Re-runnable, same reasoning as the table policies.
do $$
declare
  r record;
begin
  for r in
    select policyname from pg_policies
     where schemaname = 'storage'
       and tablename = 'objects'
       and policyname like 'lissy_%'
  loop
    execute format('drop policy if exists %I on storage.objects', r.policyname);
  end loop;
end;
$$;

-- Read: any member of the space, any of our buckets.
create policy lissy_objects_select on storage.objects
  for select to authenticated
  using (
    bucket_id in ('memory-images', 'message-images', 'voice-notes')
    and (select public.is_member())
  );

-- Write: only into your own folder, and only if you are a member.
create policy lissy_objects_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('memory-images', 'message-images', 'voice-notes')
    and (select public.is_member())
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy lissy_objects_update on storage.objects
  for update to authenticated
  using (
    bucket_id in ('memory-images', 'message-images', 'voice-notes')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id in ('memory-images', 'message-images', 'voice-notes')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy lissy_objects_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id in ('memory-images', 'message-images', 'voice-notes')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
