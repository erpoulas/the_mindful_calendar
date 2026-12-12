# Intention-based Calendar/Journal App — Project Summary

Reference doc for the wireframe (`wireframes.html`). Captures the data model and the *reasoning* behind each decision, not just the current shape — a lot of this went through multiple iterations before landing here.

---

## Core data model

```
Intention (broad, stable life domain)
 ├── Project (deliverable with a real end goal, flat tasks, optional due date)
 ├── tagged events (recurring things, e.g. workouts, family time — no
 │      object needed, just tag events to the intention repeatedly)
 └── journal entries (via the automatic "Journal" intention)

Season (optional, lightweight — name + free-text note, owns nothing)
CalendarEvent (title required, everything else optional)
Journal (multiple named journals, each with its own prompt pool)
QuickList (multiple named lists, no intention required)
WorkoutRoutine / SavedMeal (drag-and-drop libraries, schedule onto calendar)
```

### Intention
- Broad and stable: Health, Creativity, Family, Career advancement, Volunteering (user-defined, not fixed).
- Doesn't require a Project to be "real" — gets substance from a Project, journal entries, or events tagged directly to it.
- **Tracks its own frequency/streak.** Any event tagged directly to an intention (no Project attached) counts as a rep. Detail view shows: this-month count, 8-week streak bar chart, recent tagged events.
- **Multi-intention support:** a Project or event can serve more than one intention (e.g., "Weekly family time" counting toward both Family and Health). Needs a join table, not a single FK.
- A special **"Journal" intention** exists automatically — every journal entry ties to it with zero setup. Entries can *optionally* also tag other intentions.

### Project
- The only structured type under an intention — no separate recurring/habit type exists.
- **Requires a real end goal** — a specific, concrete finish condition (e.g., "Run the Cedar Falls 5k on Oct 12"), not just an open-ended checklist. This is what "done" means.
- Flat task list, no phases. Tasks are **fully reversible** — check/uncheck freely, redoing a task is normal, not a special case.
- **Due date is optional**, independent of the end goal — a project can be open-ended (no calendar deadline) while still having a real finish line.
- **Pause/resume**: pausing preserves all progress exactly as-is; resuming picks up with nothing lost.
- **"Mark complete" is a manual, independent action** — not derived from 100% task completion. You decide when the actual goal is met, even with tasks still unchecked.
- Wanting to repeat something (train for a *second* 5k) means creating a **new** Project, not reopening the old one. Completed projects stay as closed historical records.

### CalendarEvent
- **Only Title is required.** Everything else — time, location, intention, attach-to-project, notes — is optional and defaults to nothing/none.
- **Intention defaults to "— None —"**, not a pre-selected value. Has to be actively chosen.
- **Attach to Project is optional** even when an intention is picked — defaults to "just this intention."
- **All-day / no-specific-time events** are supported — live in a separate strip above the hourly grid, not positioned by time.
- **Quick Add**: a separate, minimal fast lane (title + Enter, nothing else) distinct from the full New Event form — for when you don't want to make any decisions at all.
- Notes/title/location sync to Google Calendar. Journal content never does (see Journal below).

### Journal
- **Multiple named journals** (e.g., Daily Reflection, Food Diary, Gratitude), each with its own prompt pool.
- Prompts: pick randomly, choose from a list, write your own, or **save a prompt you found elsewhere** into the pool (same capture-before-you-lose-it pattern as workouts/meals below).
- **Automatically tied to the "Journal" intention** — no picking required. Can optionally tag additional intentions per entry (e.g., a Food Diary entry might also count toward Health).
- **Two ways to get a journal entry onto the calendar:**
  1. Write spontaneously → saving automatically creates a calendar event at that moment.
  2. Pre-schedule a journal entry time via the New Event form ("Schedule a journal entry?" toggle) → opens straight into that journal when the time comes.
- Only the event title + prompt sync to Google Calendar. Entry content and attached media stay private, always.

### QuickList
- Multiple named lists (Errands, Groceries, Random ideas, etc.) — real tabs, not one flat list.
- **No intention required.** Pure capture — braindump now, deal with it later.
- Each item can be **scheduled directly into a calendar event** (pre-fills the New Event title) without leaving the list, and without being removed from the list until manually checked off.

### Workout Library / Meal Planning
- Same underlying pattern, two instances:
  - **Workout Library**: exercise clips (YouTube, timestamped) → build a routine → save it → drag onto the calendar.
  - **Meal Planning**: saved meals (name + short note, no recipe required) → drag onto the calendar.
- Solves "I saw something online and forgot about it" — capture into a library once, it's reference-able forever, and scheduling is drag-and-drop instead of a form.
- Routines/meals can carry a **default intention link** (pre-fills the New Event form when dragged) but it's a suggestion, not a lock — reusable across different purposes over time.
- Workout clips use YouTube's embed API specifically because it exposes `seekTo()`/time-tracking — Instagram/TikTok/Google Drive embeds don't, so those platforms can't support timestamp-based clip playback (see "workout video" discussion for the full reasoning if needed).

### Season
- Deliberately lightweight: a name, optional dates, and a free-text note (goals, reminders, how you're feeling).
- **Owns nothing.** Does not manage or select which intentions/projects are "in focus" — that whole earlier design (carry-over flow, per-intention selection) was cut for being too much management overhead for too little payoff.
- Shows a **read-only intention time-breakdown** (real data, not configured).
- Has a **reflection field** — quotes back the original note, asks "did you do that," pairs intention with real outcome. This is the actual payoff of the whole feature; available anytime, not gated behind the season ending.

### Dopamine menu / Affirmations
- Both are: a real pool + random pick + "save one you found" to grow the pool. Not static content — the whole point was fixing "I see good ideas online but have nowhere to put them."
- Affirmations additionally support "save mine just for today" (one-off override) separately from "add to my list" (permanent).

### Customizable panels
- Every sidebar panel (Season, breakdown chart, Projects, Quick list, Workouts, Meal planning, Journal, Dopamine, Weekly review) can be individually hidden via a "Customize panels" toggle, with a restore list for anything hidden. Directly addresses "this app has too many features for one person to use all of."

---

## Google Calendar sync
- **Two-way**, not one-way — because the person's actual workflow is editing events directly in Google Calendar, not exclusively through this app.
- Recommended implementation: **polling on app open** (fetch what changed since last sync, reconcile) rather than real-time webhooks — meaningfully less engineering for a solo build, matches how the app will actually be used (catch up when opened, not instant push).
- Only fields Google Calendar understands (time, title, location, notes) can sync in both directions. Intention/Project links are app-only forever — Google Calendar has no concept of them.

---

## Visual design direction (implemented, based on the user's Canva mockup — see `canva design/`)
- Palette: cream background `#FFFCEF`, ink text/borders `#343434`.
- Typography: **League Gothic** for headings (page titles, popup titles), **Open Sauce Sans** for body/UI text everywhere else, **Finger Paint** (handwritten style) for post-it note text.
- A blue/purple/teal gradient-wash image sits behind the calendar header, fading into the cream background.
- Each sidebar panel (Projects, Dopamine Menu, Journal, Quick List) has a matching piece of decorative art from the mockup, shown both as a small icon on its dashboard card and as larger art at the top of its popup.
- All panel art lives in `public/panel-art/`, sourced from `canva design/canva design/assets/` (the two combined source images — dice+notebook, gradient+post-it icon — were split with a one-off `sharp` script).

---

## Suggested build order

**V0 — Foundation**
Next.js, Postgres + Prisma schema, auth (Supabase Auth or Clerk).

**V1 — Core usable app**
Intentions (create/list/detail with frequency), Projects (create/detail/pause/complete), a **basic week-list calendar** (skip the pixel-positioned drag grid at first), New Event form as specified above.

**V2 — Cheap wins**
Quick List, Season, Dopamine menu, Affirmations — all low-effort, don't gate them behind bigger features.

**V3 — Expensive interactive polish**
Real drag-and-drop time-grid calendar, month view, Journal (start with one journal type, extend to multiple).

**V4 — Big scope items, last**
Workout Library (YouTube API integration), Meal Planning (reuses Workout Library's drag-drop code), Google Calendar two-way sync, customizable panels polish.

---

## Tech stack (from earlier discussion)
- **Frontend/backend:** Next.js + React
- **Database:** Postgres (Neon or Supabase) + Prisma ORM
- **Auth:** Supabase Auth or Clerk
- **Drag-and-drop:** dnd-kit
- **Media storage:** Cloudinary or Supabase Storage (for journal photo/video attachments)
- **Video:** YouTube iframe API for workout clips — no self-hosted video storage needed

---

## Instant app plan (decided 2026-12-09)

**Goal:** every screen shows up immediately and saves happen in the background, the way Google Calendar or the iPhone's Notes app works, so the user never waits on the database. Tasks are in TASKS.md under "Instant app".

**Why the app waits today:** Next.js builds each screen on the server, which reads the database, then sends it back. Stored results and preloading hide much of that, and many popup edits already show at once and save in the background, but the calendar's event form and a few other saves still wait for the server, anything not preloaded needs a round trip, and Next runs a tab's server actions one at a time, so quick saves queue up.

**How it will work instead (like Google Calendar):**
1. A **data store in the browser** holds the user's data (the surrounding weeks of events, intentions, projects, lists...), loaded in bulk at startup.
2. **Screens read from that store**, so flipping weeks or opening a popup needs no network trip.
3. A **background sync layer** saves edits (shown at once, retried, undone with a message if they truly fail), refreshes from the server now and then and when the tab comes back.

**Decisions:**
- **Stay a web app.** Speed comes from where the data lives, not from being native: a native app that asks the server for every screen is just as slow.
- **TanStack Query** is the browser's data store (caching, background refresh, instant edits with undo). A sync engine (PowerSync, ElectricSQL, Zero) was considered and set aside: it adds new infrastructure and changes the most code. It stays an option if full offline use is wanted later.
- **Route Handlers (JSON endpoints) replace server actions for saving and loading**, so saves run in parallel. They call the existing `src/lib/` functions unchanged and validate with the same Zod schemas, which the browser also uses before sending.
- **Convert one feature at a time**, calendar first (the biggest win), so the app keeps working throughout.
- **No PWA** (home-screen web app): the user doesn't want it.

**Stack changes:** UI (React, Tailwind, shadcn/Base UI, dnd-kit), data access (`src/lib/`, Prisma), database and sign-in (Supabase), Google sync and hosting (Vercel) stay. New: TanStack Query. Changing: screens move from Server Components to Client Components reading the store; saving moves from server actions to Route Handlers. Shrinking: the stored-results layer (`stored-reads.ts`, Next's Data Cache). AGENTS.md's popup, stored-results and server-action rules get rewritten to match.

**Baseline to beat (measured 2026-12-09):** the deployed app, a fresh /demo account, laptop size (1280×800), headless Chrome on a home connection; the middle value of 5 tries. "Shown" is from the click until the result is on screen. Rerun with `node scripts/measure-clicks.mjs` (see the top of that file).

| Click | Shown | Waits on the server? |
|---|---|---|
| Load the dashboard (full page) | 600 ms (up to 870) | **Yes**: the server builds the page (~430 ms) and nothing is kept in the browser between visits |
| Open any of the 8 popups | 40–90 ms | No: preloaded |
| Close a popup | 47 ms | No |
| Next week (a week not seen yet) | 31 ms | No: the arrow preloads the next week (~300 ms in the background) |
| Previous week (seen already) | 23 ms | No |
| Week to month / month to week | 75 / 33 ms | No: preloaded |
| Create an event | 550 ms (up to 870) | **Yes**: the form stays open until the save (~490 ms) finishes |
| Open an event's edit form | 365 ms (up to 550) | **Yes**: event forms aren't preloaded; the frame shows at ~40 ms, then "Loading…" |
| Save an event edit | 600 ms | **Yes**: as with creating |
| Drag an event | 37 ms (once 395) | No: moves at once, saves in the background (~385 ms) |
| Add a list item | 14 ms | No: saves in the background (~420 ms) |
| Tick a list item | 11 ms | No: saves in the background (~320 ms) |
| Save a journal page ("Saved" shows) | 325 ms | Only the "Saved" note waits; typing never does |

What this shows:
- **The event form is the main wait:** creating, opening and saving an event cost about 1.5 s of waiting in all. That is the calendar step of this plan.
- **A hidden cost after every save:** the save makes Next throw away the browser's preloaded screens, and the app preloads every popup, the neighbouring weeks and the month view again: 12–16 requests, about 2 s of background traffic per save. Nothing waits on screen, but on a phone connection it competes with the next click.
- **Opening the app** waits on the server every time. Keeping the store on disk (IndexedDB) was planned to fix that and then dropped (2026-12-12) after measuring the live site: the server's HTML already shows the events before the app's code starts (laptop: events at 300–1200 ms, the app started at about the same time; phone with a slowed CPU and network: events at 650–1070 ms, the app started at 1160–1840 ms). A disk copy can only be read once the app has started, so it would be no faster on a laptop and about half a second slower on a phone. What varies is the server's wait for the database (280–1200 ms on a laptop).
- **Not covered, and slower in real use:** jumping several weeks at once (only the next week is preloaded), a real account with more data, and a phone on mobile data.

**Measured again after the move (2026-12-12),** same setup:

| Click | Before | After |
|---|---|---|
| Load the dashboard (full page) | 600 ms | 370 ms (up to 1310) |
| Open any of the 8 popups | 40–90 ms | 60–85 ms |
| Next week / previous week | 31 / 23 ms | 32 / 45 ms |
| Create an event | 550 ms | 82 ms (the form closes at once, saves in the background) |
| Open an event's edit form | 365 ms | 368 ms (still drawn on the server) |
| Save an event edit | 600 ms | 93 ms |
| Drag an event | 37 ms | 56 ms |
| Add / tick a list item | 14 / 11 ms | 15 / 15 ms |

Still left: opening an event's edit form waits on the server, and an event save still sets off about 1 s of background reloads (8 page loads after the redraw).

**Phone app, later (optional):** the endpoints and the browser data store are exactly what a phone app needs, so this rework is its groundwork.
- **Capacitor first:** wraps this same web app in a real App Store app. Reuses nearly all the code and keeps the custom look (glass, art, handwriting) exactly. Feels slightly "web" in motion (no real swipe-back, web keyboard and scrolling), so it needs polish: switch off web give-aways (text selection on long-press, tap flash, page bounce), keep text boxes at 16px or more (iPhone zooms in on smaller ones), space around the notch and home bar, add haptics.
- **React Native (Expo) if that feel isn't good enough:** a truly native app (real scrolling, swipe-back, native-thread animations, real text fields, menus and date pickers) in the same TypeScript and React. Reuses the endpoints, TanStack Query, Zod rules and types, but rebuilds every screen: the drag-and-drop calendar (dnd-kit is web-only) and the glass, gradient and mask effects (native add-ons such as Expo's blur and gradient components) need redoing.
- **Not Swift:** it would mean a second, separate codebase for Apple devices only, with the website maintained apart.
- Home-screen widgets need a small Swift (SwiftUI) piece either way.
