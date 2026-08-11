-- =============================================================================
-- lissy — bootstrap helper
--
-- There is deliberately no "sign up" flow and no trigger that turns any new
-- auth user into a member. Membership is granted by hand, exactly twice.
--
-- Usage (Supabase dashboard -> SQL editor, after creating both users under
-- Authentication -> Users with "auto confirm" on):
--
--   select public.bootstrap_profile(
--     'you@example.com', 'owner',   'Your Name', 'your nickname', 'Europe/Berlin', 32);
--   select public.bootstrap_profile(
--     'eliece@example.com', 'partner', 'Eliece',  'Lissy',         'Asia/Manila',   270);
--
--   update public.space_settings set relationship_start = '2024-05-17';
--
-- The function is executable only by the postgres/service role, so it can
-- never be reached from the browser.
-- =============================================================================

create or replace function public.bootstrap_profile(
  p_email        text,
  p_role         text,
  p_display_name text,
  p_nickname     text default null,
  p_timezone     text default 'UTC',
  p_hue          integer default 270
)
returns public.profiles
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  uid    uuid;
  result public.profiles;
begin
  select u.id into uid
    from auth.users u
   where lower(u.email) = lower(trim(p_email))
   limit 1;

  if uid is null then
    raise exception
      'no auth user with email %. Create it under Authentication -> Users first.', p_email;
  end if;

  insert into public.profiles (id, role, display_name, nickname, timezone, hue)
  values (uid, p_role, p_display_name, nullif(trim(coalesce(p_nickname, '')), ''), p_timezone, p_hue)
  on conflict (id) do update
     set role         = excluded.role,
         display_name = excluded.display_name,
         nickname     = excluded.nickname,
         timezone     = excluded.timezone,
         hue          = excluded.hue
  returning * into result;

  return result;
end;
$$;

revoke all on function
  public.bootstrap_profile(text, text, text, text, text, integer)
  from public, anon, authenticated;
