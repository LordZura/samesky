# same sky

A small private website for two people.

Not a product, not a template: one night sky, one thread of light running
through it, and warm paper for anything either of you actually wrote.

---

## What is in it

| Page       | What it does |
| ---------- | ------------ |
| `/`        | The greeting, the centrepiece, how long you have been together, the real distance between you, both clocks, and the countdown to the next time you meet. |
| `/messages`| Things you write for her over time. **give me one** draws a random one from the whole archive; you can also browse them all. |
| `/memories`| A year-then-month archive rather than a calendar. Text first, pictures second. |
| `/map`     | A hand-drawn globe with both of your points and a great circle between them. **update my location** asks the browser once, and only when you press it. |
| `/today`   | The living part: a small status each, a question of the day you answer separately, little notes, and voice notes. |
| `/future`  | A shared list of things you want to do. Finished ones move into a "done" section, and can be turned into a memory. |

---

## How you get in

There are no accounts, no passwords and no login. The first time either of you
opens the link, the site asks **who's this?** and you tap your own name. That
choice is remembered in a cookie for five years, and you can change it any
time from the avatar in the header.

That means the privacy of this site is the secrecy of its link, and nothing
else. Anyone who has the URL can read and write everything in it. That is a
deliberate choice for what this is: an unlisted page for two people, not a
service. If that ever stops being true, `supabase/migrations/0001_schema.sql`
still contains the full row-level-security model and can be turned back on.

## Setup

You need a free Supabase project and about five minutes.

### 1. Install

```bash
npm install
```

### 2. Run the migrations

Make a project at [supabase.com](https://supabase.com), then go to
**SQL Editor** and paste and run each file, in order:

1. `supabase/migrations/0001_schema.sql` — tables, indexes, functions
2. `supabase/migrations/0002_storage.sql` — the storage buckets
3. `supabase/migrations/0004_open_access.sql` — **opens everything up and
   creates the two of you**

Skip `0003_bootstrap.sql`; it belonged to the account-based model and `0004`
deletes what it created.

All of them are safe to run more than once, and `0004` creates the buckets
itself if `0002` was skipped.

`0004` seeds two profiles — `Zu` (owner) and `Eliece`/`Lissy` (partner). Edit
the names, timezones and colours at the bottom of that file before running it,
or just change them later from inside the site.

Optionally set the day it started:

```sql
update public.space_settings set relationship_start = '2024-05-17';
```

You can also leave that out and set it from the home page on your first visit.

And optionally seed three starter prompts for the question of the day by
running `supabase/seed.sql`.

There is no fake relationship content anywhere in this project. Nothing in it
pretends to be either of you.

### 3. Environment

```bash
cp .env.example .env.local
```

Fill in the two Supabase values from **Project Settings → API**, in
`.env.local` — not in `.env.example`, which is committed. The other three are
optional and documented in the file.

The service-role key is **not used by this project** and must never be added.

### 4. Run it

```bash
npm run dev
```

Open http://localhost:3000 and pick who you are.

---

## Commands

```bash
npm run dev        # development server
npm run build      # production build
npm start          # serve the production build
npm run check      # typecheck + lint
```

---

## Deploying

Vercel, and nothing else is needed:

1. Push the repository to GitHub
2. Import it at [vercel.com/new](https://vercel.com/new)
3. Add the same environment variables from `.env.local`
4. Deploy

The whole thing fits inside the free tiers of both. There are no map tiles to
pay for, no image CDN, and no third-party API keys.

Keep the URL to yourselves. Vercel gives every project a guessable-ish
`*.vercel.app` name, so if that bothers you, rename the project to something
nobody would type by accident.

---

## How it is built

### The shape of it

```
src/
  app/
    (space)/          every page, sharing the nav shell
    who/              "who's this?" - the one screen before you are in
  components/
    marks/            the logo, the icon set - the identity pieces
    scene/            the starfield and the homepage centrepiece
    ui/               buttons, fields, sheets, empty states
    home|messages|memories|map|today|future/
  lib/                dates, geography, storage, permissions, session
  server/
    actions/          every mutation, as a server action
    queries/          every read, server-only
  types/database.ts   hand-written to match the SQL exactly
supabase/
  migrations/         schema, RLS, storage policies, bootstrap helper
```

### Decisions worth knowing about

**The map is drawn, not embedded.** An orthographic projection of a simplified
world outline (Natural Earth 110m, 55 kB), rendered as SVG with `d3-geo` in the
site's own palette. No tile server, no API key, no per-view cost, and it does
not look like someone else's product dropped into the page. Drag it to spin it.

**Distance is real.** A great-circle (haversine) calculation over the stored
coordinates, done on the server. Coordinates are stored at full precision and
only ever leave the server rounded to three decimals (~110 m), which is
invisible at globe zoom. No page ever prints a coordinate.

**Location is never tracked.** The browser is asked for a position only when
someone presses the button, once. A refusal is a dead end, not a prompt that
returns: it opens a city search instead. Place names come from Nominatim
(OpenStreetMap), which needs no account.

**"Next meeting" is a query, not a flag.** A meeting counts as current until
its end time, or twelve hours after it starts when no end was given. That is
why the countdown can never sit on a negative number: once a meeting passes it
simply stops matching, and appears in the archive underneath instead.

**The question of the day hides the other answer** until you have written
yours — and not with CSS. The other person's answer is not in the page payload
at all until your own row exists.

**Random messages are drawn in Postgres.** A `random_message(exclude_ids)`
function, with the ids already seen this session kept in `sessionStorage`, so
nothing repeats back-to-back. When the exclusion list has covered everything it
resets rather than returning nothing.

**Nothing is generated on your behalf.** No AI-written messages, no filler
memories, no seeded relationship content. The application is the container.

### Access

Deliberately wide open, by choice — see "How you get in" above.

- Row level security is off and the `anon` role holds full grants, because
  there is no signed-in user to key policies on.
- Storage buckets are public, so images and voice notes are permanent URLs
  rather than signed ones. Faster and cacheable; also guessable if someone had
  the object path.
- Who may delete or edit what is still enforced — but only in the app, by the
  profile in your cookie. It stops the two of you from stepping on each other's
  things, not a stranger.
- The service-role key appears nowhere in this codebase.
- Every page sends `X-Robots-Tag: noindex`, so the link cannot turn up in a
  search result.

Since the whole model rests on the link staying private: do not put the
deployed URL anywhere public, and keep `.env.local` out of git (it already is).

### Performance

- Server components by default; client components only where something has to
  tick, record, drag or subscribe.
- The homepage centrepiece is server-rendered SVG with CSS animation — the
  whole ambient scene ships zero JavaScript.
- No animation library. Page transitions are a CSS keyframe on a `template.tsx`
  that remounts on navigation.
- `supabase-js` is imported lazily, so its ~70 kB only loads when someone
  actually uploads a file or opens a page with a live subscription.
- Photos are downscaled and re-encoded to WebP in the browser before upload.
- Storage URLs are permanent, so the browser and `next/image` cache them
  indefinitely instead of re-fetching a freshly signed link every hour.
- Realtime runs on exactly two pages and three tables, and refetches on
  resubscribe and on tab focus so a dropped connection recovers on its own.
- No middleware at all — the identity check is a cookie read in one layout.

Every route builds to 103–124 kB of First Load JS, most of which is React
itself.

### Accessibility

Semantic landmarks, a skip link, labelled controls, visible focus rings,
44 px touch targets, and text colours checked against the background rather
than eyeballed. `prefers-reduced-motion` removes the drifting lights entirely
and collapses every other animation to its resting state.

---

## Maintaining it

Nothing that changes regularly needs a code change:

| Thing | Where |
| ----- | ----- |
| Messages, memories, notes, voice notes, questions | Written in the site |
| Next meeting | `/` → **set a date** |
| Relationship start date | `/` → **set the day** (or `space_settings`) |
| Your name, nickname, timezone, colour | Avatar in the header |
| Which of you is looking | Avatar in the header → **not you? switch** |
| Locations | `/map` |
| Future list | `/future` |

Two things are deliberate code-level decisions rather than settings:

- **Only the `owner` role sees the message composer.** Messages are the one
  one-directional feature — he writes, she discovers. To make it mutual, add
  `'partner'` to `MESSAGE_AUTHOR_ROLES` in `src/lib/permissions.ts`. The
  database already allows it; that line is the whole change.
- **There are no avatar photos.** Each person is drawn as their initial in
  their own hue. It stays sharp, never shifts the layout, and does more for the
  site's identity than two cropped selfies would.

### Cleaning up orphaned files

If an upload ever succeeds but its database row does not, the object is left
behind. The app cleans up after itself in every path it controls, but to check:

```sql
-- memory images with no row pointing at them
select o.name
from storage.objects o
where o.bucket_id = 'memory-images'
  and not exists (
    select 1 from public.memory_images mi where mi.storage_path = o.name
  );
```

Swap the bucket and table for `message-images`/`messages.image_path` or
`voice-notes`/`voice_notes.storage_path`.

### Regenerating the database types

`src/types/database.ts` is hand-written to match the SQL. If you change the
schema, either edit it to match or replace it wholesale:

```bash
npx supabase gen types typescript --project-id <your-project-ref> --schema public > src/types/database.ts
```

---

## Attribution

Coastlines from [Natural Earth](https://www.naturalearthdata.com/) via
[world-atlas](https://github.com/topojson/world-atlas), public domain.
Place names from [OpenStreetMap](https://www.openstreetmap.org/copyright)
via Nominatim. Typefaces: Fraunces, Instrument Sans and Shantell Sans, all
open licensed.
