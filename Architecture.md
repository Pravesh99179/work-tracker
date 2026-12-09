# Architecture

Work Tracker is a local-first single-page app. All data lives in the browser and the app works offline once loaded. Optional cloud sync through Supabase (free tier) keeps devices in step when the user signs in.

## Stack

| Layer | Choice | Why |
|---|---|---|
| UI | React 19 + TypeScript | Typed components, `useSyncExternalStore` for a dependency-free store |
| Build | Vite | Fast dev server, simple static output for any host (GitHub Pages, Vercel, Netlify) |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`) | Tokens as CSS variables, utility classes, no config file |
| Fonts | General Sans (Fontshare CDN link in `index.html`) + IBM Plex Mono (`@fontsource/ibm-plex-mono`, bundled) | Playful editorial look; the sans falls back to `system-ui` offline |
| Components | shadcn/ui (new-york style, Radix primitives) | Accessible dialogs, sheets, popovers, accordions, toggles; code lives in the repo |
| Icons | lucide-react | Matches shadcn |
| Dates | Native `Date` + `src/lib/dates.ts` | Local-day strings only; no timezone library needed |
| Toasts | sonner | Undo actions and reminder alerts |
| Sync (optional) | Supabase (`@supabase/supabase-js`) | Free Postgres + email/password auth (magic-link fallback) + realtime; row-level security per user |
| Install / offline | Web app manifest + a hand-written service worker (`public/sw.js`), no plugin | "Add to Home Screen" on iPhone and Android; opens offline |
| AI tidy (optional) | Claude (`claude-opus-5-5`) via a Supabase Edge Function using `@anthropic-ai/sdk` | Rewrites note points and extracts action items; the Anthropic key stays a server secret |

## Folder structure

```
src/
  main.tsx                 Entry: mono font, global CSS, <App/>, registers the service worker (production only)
  App.tsx                  Providers (tooltip, composer, toaster) + view switch
  index.css                Tailwind import, design tokens (light + dark), keyframes, playful utilities (.marker, .btn-pop, .paper, .lift)
  lib/
    types.ts               Data model (Project, Note, Reminder, Settings, AppData)
    store.ts               Local-first store: state, persistence, actions
    sync.ts                Optional Supabase sync: auth, change queue, pull/push, realtime
    tidy.ts                Calls the tidy-note Edge Function, applies the rewrite, merges action items, Undo
    insights.ts            Pure derivations: notes by day, missed days, streak, quarter summary, copy text
    dates.ts               Local date helpers, quarter maths (Jan or Apr start)
    colors.ts              Project palette, SLATE fallback, POC colours, initials
    utils.ts               cn() class merge helper
  hooks/
    use-route.ts           Hash routing (#today, #calendar, #actions, #summary, #projects, #reminders)
    use-notifier.ts        30-second loop: due reminders + daily nudge -> toast + browser notification
    use-theme.ts           Applies .dark from settings (system / light / dark)
    use-now.ts             Minute ticker so "due" states refresh
    use-mobile.ts          Breakpoint hook (768px)
  components/
    ui/                    shadcn/ui components (generated code, edit freely). Dialog, Popover and Sheet are patched to become bottom sheets on phones via bottom-sheet.tsx (useIsMobile, 768px)
    layout/                AppShell (sidebar, header, bottom tab bar), SettingsDialog
    notes/                 NoteComposer, PointsEditor, PocInput, ProjectPicker, NoteCard, ComposerProvider
    calendar/              MonthCalendar with day Sheet
    shared/                Alerts, CountUp, PocAvatars, ProjectDot, DayScene (animated SVG strip; remembers the last day it showed in localStorage["work-tracker:scene-day"], device-only, not synced)
  views/                   TodayView, CalendarView, ActionsView, SummaryView, ProjectsView, RemindersView
public/
  manifest.webmanifest     Name, start URL (#today), standalone display, icons
  sw.js                    Service worker: offline app shell, cached build files
  apple-touch-icon.png     180px home-screen icon for iOS; icon-192/512.png for the manifest (full-bleed lime "W", the OS rounds the corners)
supabase/
  schema.sql               Table, trigger, RLS policy and realtime publication for sync
  functions/tidy-note/     Edge Function (Deno): checks the user is signed in, asks Claude to rewrite points and list action items (structured JSON output)
```

## Data model

```ts
Project  { id, name, color, archived, createdAt }
Note     { id, projectId, date: "YYYY-MM-DD", points: string[], rawPoints?: string[], actions?: ActionItem[], pocs: string[], minutes?: number, createdAt, updatedAt }
ActionItem { id, text, done }
Reminder { id, text, due: "YYYY-MM-DDTHH:mm", projectId?, done, notified? }
Settings { quarterStartMonth: 0 | 3, daysOff: string[], nudgeAt: "HH:mm" | "", theme, autoTidy: boolean }
AppData  { version: 1, projects, notes, reminders, settings }   // records keyed by id
```

Key decisions:

- **A note is the unit of work.** One note = one project on one day, with bullet points. Several notes per day are normal.
- **Time is optional.** Summaries count *active days per project* first and show logged time only when present.
- **The calendar is derived, never stored.** Days are "marked" by grouping notes by `date`, so editing or deleting a note updates the calendar instantly and nothing can drift.
- **Dates are local strings** (`YYYY-MM-DD`), built with `ymd()` and parsed with `parseDay()`. `toISOString()` is never used for days, because it converts to UTC and shifts dates for users east or west of UTC.
- **Projects are created implicitly** by typing a new title in the composer (`ensureProject`, case-insensitive match).
- **Missed days** = weekdays in the last 14 days with no notes, after the first note ever, excluding `daysOff`.

## State and persistence

`src/lib/store.ts` holds one immutable `AppData` object.

- Components read with `useStore(selector)` / `useData()` (built on `useSyncExternalStore`).
- Actions (`saveNote`, `deleteNote`, `ensureProject`, `addReminder`, `updateSettings`, ...) replace the object, write it to `localStorage["work-tracker:v1"]`, and notify subscribers.
- A `storage` event listener keeps several open tabs in sync.
- Deletes return the removed item so the UI can offer **Undo** (`restoreNote`, `restoreReminder`).
- `exportJSON` / `importJSON` provide a backup path between devices.

## Cloud sync

`src/lib/sync.ts` adds optional sync without changing views or action signatures. It turns on only when `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set (see README).

**Keys.** Real values live only in `.env.local`, which `.gitignore` excludes (`.env`, `.env.*`, `*.local`). Only `.env.example` with empty values is committed. Vite inlines `VITE_*` values into the built bundle, so only the public anon/publishable key may go there, never the service-role key; `dist/` is git-ignored as well.

- **Storage.** One table, `records (user_id, kind, id, data jsonb, deleted, updated_at, synced_at)`. `kind` is `project`, `note`, `reminder` or `settings`. Row-level security limits every row to its owner.
- **Local changes.** The store calls `onLocalChange(prev, next)` after each action. Because the store is immutable, sync finds changed records by object identity and queues them in `localStorage["work-tracker:sync-pending"]` with an edit timestamp. The queue survives reloads and offline periods.
- **Push.** Debounced upsert of queued records. A deleted record is sent as a tombstone (`deleted: true`) so other devices remove it too.
- **Pull.** Rows with `synced_at` (server time, set by a trigger) newer than the device's cursor. Runs on sign-in, window focus, reconnect, every 5 minutes, and on realtime events for the user's rows. Remote data is applied with `applyRemote`, which does not re-queue it.
- **Conflicts.** Per record, last write wins on `updated_at`. A queued local edit newer than the remote row is kept and pushed; otherwise the remote row wins.
- **First sign-in on a device** queues every local record. Notes keep their own `updatedAt`; projects, reminders and settings get an old timestamp so existing cloud data takes priority.
- **Auth.** Personal app: one account, created in the Supabase dashboard; the app never creates users (`shouldCreateUser: false`). Everyday sign-in is email + password (`signInWithPassword()`); the signed-in user can set or change it (`setPassword()` → `auth.updateUser`). The session persists in localStorage, so each browser signs in once. Fallback: email magic link with the PKCE flow, so the callback arrives as `?code=` and does not clash with hash routing. The same email can carry a one-time code (`{{ .Token }}` in the Supabase template), checked with `verifyCode()` → `auth.verifyOtp({ type: "email" })`. The code is the only way to sign in inside the installed iPhone app, which has its own storage while email links open in Safari.

Known limits: two devices that create a project with the same name while offline end up with two projects; client clocks decide conflicts.

## AI tidy (optional)

Turns quick jottings into clear points and finds follow-ups. It needs cloud sync configured and the user signed in, because the call goes through the `tidy-note` Supabase Edge Function. The Anthropic key is a function secret (`supabase secrets set ANTHROPIC_API_KEY=...`), never a `VITE_*` variable.

- **Save first, tidy after.** The composer saves the note as typed, then `tidyNote()` runs in the background when `settings.autoTidy` is on and the points changed. Offline, signed out or on error, the note simply stays as typed.
- **The function** rejects requests without a signed-in user (the anon key alone is not enough), caps input at 60 points / 12,000 characters, and calls `claude-opus-5-5` at `effort: "low"` with a JSON-schema structured output `{ points: string[], actions: string[] }`. It opts into server-side refusal fallbacks (`fallbacks: "default"`, beta `server-side-fallback-2026-07-01`).
- **Applying the result.** If the note was edited or deleted while Claude worked, the result is dropped. Otherwise `points` is replaced, the typed version is kept in `rawPoints` (cleared when the user edits the points), and `actions` are merged: items with the same text keep their id and done state, finished items are kept, open ones that disappeared are dropped.
- **Sync.** `rawPoints` and `actions` are part of the note record, so they sync with it. Ticking an action bumps the note's `updatedAt`.

## Install and offline (PWA)

- `index.html` links `manifest.webmanifest` and `apple-touch-icon.png` and sets the `apple-mobile-web-app-*` meta tags (status bar style `default`, so content never sits under the status bar).
- `main.tsx` registers `sw.js` at `BASE_URL` in production builds only; dev never has a service worker.
- `sw.js` handles same-origin GETs only. Page loads are network first and fall back to the cached shell (`./`), so a deploy is picked up on the next online load. Files under `/assets/` (hashed names) are cache first; other files (icons, manifest) are served from cache and refreshed in the background. Supabase, Edge Functions and the Fontshare font are never cached (the sans falls back to `system-ui` offline). Bump `CACHE` in `sw.js` to drop every old cache.
- On iOS the installed app's `localStorage` is separate from Safari's; data arrives by signing in to sync or importing a backup.

## Routing

Hash routing (`#today`, `#calendar`, `#actions`, ...) via `useRoute()`. No router dependency, deep links work on static hosting without rewrites.

## Reminders and notifications

`useNotifier` runs every 30 seconds while the app is open:

1. Any reminder past its due time that has not been notified gets a toast (with **Done**) and a browser notification, then `notified: true`.
2. On weekdays, after `settings.nudgeAt`, if there are no notes for today and no nudge has fired today, it shows "What did you work on today?" with an **Add notes** action.

Browser notifications need permission (Reminders view). They only fire while a tab is open; background push would need a service worker and a push server.

## Build and deploy

`npm run build` runs `tsc -b` then `vite build` into `dist/`. Deploy `dist/` to any static host. Installing on a phone and the service worker need HTTPS (or `localhost`). For GitHub Pages under a sub-path, set `base: "/work-tracker/"` in `vite.config.ts`.
