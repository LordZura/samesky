-- =============================================================================
-- lissy — optional seed
--
-- This file contains NO relationship content. Messages, memories, notes and
-- statuses are yours to write; nothing here pretends to be either of you.
--
-- The only thing seeded is a small starter queue for "question of the day",
-- so the feature has something to show on day one. They are the three example
-- prompts from the brief. Delete this file, or the rows, if you would rather
-- start from an empty queue and write your own in the app.
--
-- Run it after 0003_bootstrap.sql, because questions are attributed to the
-- owner profile.
-- =============================================================================

insert into public.questions (prompt, created_by, status)
select p.prompt, o.id, 'queued'
from (
  values
    ('what should we do when we meet?'),
    ('what made you laugh today?'),
    ('what place should we visit together someday?')
) as p(prompt)
cross join lateral (
  select id from public.profiles where role = 'owner' limit 1
) as o
where not exists (
  select 1 from public.questions q where q.prompt = p.prompt
);
