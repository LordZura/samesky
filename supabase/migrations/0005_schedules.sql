-- =============================================================================
-- lissy - schedules
--
-- One repeating daily shape per person, for the "our day" timeline on the
-- homepage: when they sleep, when they work, and by subtraction when they are
-- free.
--
-- The times here are wall-clock times in the *owner's* timezone
-- (public.profiles.timezone), with no date and no offset attached. Turning
-- them into real instants is the app's job, because the answer depends on
-- which day you are asking about - see src/lib/schedule.ts.
--
-- Follows the open model established in 0004: no RLS, anon granted directly.
-- Safe to run more than once.
-- =============================================================================

create table if not exists public.profile_schedules (
  profile_id  uuid primary key references public.profiles (id) on delete cascade,

  -- `time` rather than text: it is exactly "a wall-clock time, no date", and
  -- it rejects 25:00 without a regex.
  sleep_start time not null,
  sleep_end   time not null,

  has_work    boolean not null default false,
  work_start  time,
  work_end    time,

  updated_at  timestamptz not null default now(),

  -- A zero-length period has no sensible reading, so it is refused here as
  -- well as in the server action.
  constraint profile_schedules_sleep_nonzero check (sleep_start <> sleep_end),

  -- Work is all-or-nothing: either it is off and both ends are empty, or it is
  -- on and both ends are present and different.
  constraint profile_schedules_work_complete check (
    (has_work = false and work_start is null and work_end is null)
    or (
      has_work = true
      and work_start is not null
      and work_end is not null
      and work_start <> work_end
    )
  )

  -- Note: "sleep must not overlap work" is deliberately not a CHECK. Either
  -- period may wrap past midnight, so the test is an interval intersection on
  -- a 24-hour circle rather than a comparison - validateSchedule() in
  -- src/lib/schedule.ts owns it, and the server action runs it on every save.
);

create or replace trigger profile_schedules_touch before update on public.profile_schedules
  for each row execute function public.touch_updated_at();

alter table public.profile_schedules disable row level security;

grant select, insert, update, delete on public.profile_schedules to anon, authenticated;
