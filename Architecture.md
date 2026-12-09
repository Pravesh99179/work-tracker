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
    actions.ts             Free on-device action-item detection: hand marks, phrases, deadlines, task verbs; derives the list per note
    links.ts               Links on notes and calls: URL normalising (web links only), kind + label from the URL (Jira/Linear/GitHub tickets, Google/Notion/Confluence docs, Figma, Loom, Slack), list cleaning, report text
    research.ts            User research: feedback type (pain / ask / love / note) and feature per call point, grouping by feature and person, feature report text
    goals.ts               Goals: starting PD2 framework, on-device point-to-signal linking (#tags, keywords), quarter progress, monthly rating prompt, report text
    insights.ts            Pure derivations: notes by day, missed days, streak, quarter summary, copy text
    dates.ts               Local date helpers, quarter maths (Jan or Apr start)
    colors.ts              Project palette, SLATE fallback, POC colours, initials
    utils.ts               cn() class merge helper
  hooks/
    use-route.ts           Hash routing (#today, #calendar, #actions, #goals, #research, #summary, #projects, #reminders)
    use-notifier.ts        30-second loop: due reminders + daily nudge -> toast + browser notification
    use-theme.ts           Applies .dark from settings (system / light / dark)
    use-now.ts             Minute ticker so "due" states refresh
    use-mobile.ts          Breakpoint hook (768px)
  components/
    ui/                    shadcn/ui components (generated code, edit freely). Dialog, Popover and Sheet are patched to become bottom sheets on phones via bottom-sheet.tsx (useIsMobile, 768px)
    layout/                AppShell (sidebar, header, bottom tab bar), SettingsDialog
    notes/                 NoteComposer, PointsEditor, PocInput, ProjectPicker, NoteCard, ComposerProvider
    calendar/              MonthCalendar with day Sheet
    goals/                 GoalChips + GoalPicker (on note points), GoalEditor (dialog)
    research/              CallEditor, PersonEditor + PersonProfile (dialogs), feedback-bits (ToneBadge/ToneButton, ToneBar, FeedbackRow, FeatureChip, PersonAvatar, TagInput, PickInput)
    shared/                LinkChips + LinksInput (links on notes and calls), Alerts, CountUp, PocAvatars, ProjectDot, DayScene (animated SVG strip; remembers the last day it showed in localStorage["work-tracker:scene-day"], device-only, not synced)
  views/                   TodayView, CalendarView, ActionsView, GoalsView, ResearchView, SummaryView, ProjectsView, RemindersView
public/
  manifest.webmanifest     Name, start URL (#today), standalone display, icons
  sw.js                    Service worker: offline app shell, cached build files
  apple-touch-icon.png     180px home-screen icon for iOS; icon-192/512.png for the manifest (full-bleed lime "W", the OS rounds the corners)
supabase/
  schema.sql               Table, trigger, RLS policy and realtime publication for sync
```

## Data model

```ts
Project  { id, name, color, archived, createdAt }
Link     { url, label }   // label "" = worked out from the URL
Note     { id, projectId, date: "YYYY-MM-DD", points: string[], pocs: string[], minutes?: number, links?: Link[], actionsDone?: string[], actionsAdded?: string[], actionsHidden?: string[], goalsAdded?: string[], goalsHidden?: string[], createdAt, updatedAt }
Reminder { id, text, due: "YYYY-MM-DDTHH:mm", projectId?, done, notified? }
Goal     { id, title, description, order, signals: Signal[], ratings: { "YYYY-MM": 1-4 }, createdAt, updatedAt }
Signal   { id, name, target: number, tag: string, keywords: string[] }   // lives inside its Goal
Person   { id, name, persona, role, company, contact, about, createdAt, updatedAt }
Call     { id, personId, date: "YYYY-MM-DD", title, features: string[], points: string[], notes?: string, links?: Link[], link? (older calls, read via callLinks), tones?: { pointKey: "pain" | "ask" | "love" | "note" }, createdAt, updatedAt }
Settings { quarterStartMonth: 0 | 3, daysOff: string[], nudgeAt: "HH:mm" | "", theme, autoActions: boolean, goalQuarter: "YYYY-MM-DD" | "", goalBackfill: boolean }
AppData  { version: 1, projects, notes, reminders, goals, people, calls, settings }   // records keyed by id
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

- **Storage.** One table, `records (user_id, kind, id, data jsonb, deleted, updated_at, synced_at)`. `kind` is `project`, `note`, `reminder`, `goal`, `person`, `call` or `settings`. A database created before goals or user research existed needs the two `alter table` lines in `schema.sql` (they widen the `kind` check). Until then, push sends each newer kind (`goal`, `person`, `call`) in its own batch after everything else; when the server rejects one (check violation `23514`) the rest is still marked sent, that kind stays queued, and the status shows "goals need a database update" or "user research needs a database update". Row-level security limits every row to its owner.
- **Local changes.** The store calls `onLocalChange(prev, next)` after each action. Because the store is immutable, sync finds changed records by object identity and queues them in `localStorage["work-tracker:sync-pending"]` with an edit timestamp. The queue survives reloads and offline periods.
- **Push.** Debounced upsert of queued records. A deleted record is sent as a tombstone (`deleted: true`) so other devices remove it too.
- **Pull.** Rows with `synced_at` (server time, set by a trigger) newer than the device's cursor. Runs on sign-in, window focus, reconnect, every 5 minutes, and on realtime events for the user's rows. Remote data is applied with `applyRemote`, which does not re-queue it.
- **Conflicts.** Per record, last write wins on `updated_at`. A queued local edit newer than the remote row is kept and pushed; otherwise the remote row wins.
- **First sign-in on a device** queues every local record. Notes, goals, people and calls keep their own `updatedAt`; projects, reminders and settings get an old timestamp so existing cloud data takes priority. The starting goals have fixed ids (`pd2-*`) and `updatedAt: 1`, so two devices that both start with them sync as one set and any real edit wins.
- **Auth.** Personal app: one account, created in the Supabase dashboard; the app never creates users (`shouldCreateUser: false`). Everyday sign-in is email + password (`signInWithPassword()`); the signed-in user can set or change it (`setPassword()` → `auth.updateUser`). The session persists in localStorage, so each browser signs in once. Fallback: email magic link with the PKCE flow, so the callback arrives as `?code=` and does not clash with hash routing. The same email can carry a one-time code (`{{ .Token }}` in the Supabase template), checked with `verifyCode()` → `auth.verifyOtp({ type: "email" })`. The code is the only way to sign in inside the installed iPhone app, which has its own storage while email links open in Safari.

Known limits: two devices that create a project with the same name while offline end up with two projects; client clocks decide conflicts.

## Action items

Follow-ups are found for free on the device (`src/lib/actions.ts`): no AI, no network, works offline.

- **Derived, never stored as records.** Like the calendar, the action list is computed from note points on every render (`noteActions(note, auto)`), so old notes get action items too and nothing can drift. A note keeps only three small lists of *point keys* (lower-case text without the hand mark): `actionsDone`, `actionsAdded` (marked by hand), `actionsHidden` (removed from the list). They sync with the note. `saveNote` and the action setters prune keys whose point no longer exists; editing a point's text makes it a new item.
- **Is a point an action item?** Hidden always wins. Otherwise yes when it starts with a hand mark (`[ ]`, `TODO`, `To do:`, `Action:`, `AI:`, `Follow-up:`) or is in `actionsAdded`. Otherwise, when `settings.autoActions` is on, the detector decides: open phrases ("need to", "will", "I'll", "waiting on", "pending", "follow up", "next steps", "TBD" ...), deadline hints ("by Friday", "before EOD", "due 12th", "tomorrow"), or an instruction-style first word ("Send", "Ask", "Check", "Set up" ...). Words that are often nouns ("Release", "Update", "Review", "Call" ...) count only when an object follows ("Update the README", not "Update on the migration"). Past tense never matches.
- **Store actions.** `setActionDone(noteId, key, done)` and `setPointAction(noteId, point, on)` patch the note and bump `updatedAt`, so sync treats them as the newest edit.

## Goals

Quarterly goals (`src/lib/goals.ts`), measured by evidence linked from notes, for free on the device: no AI, no network.

- **Starting framework.** New data, and data saved before goals existed (`goals` missing), gets the 10 PD2 design competencies with two signals each and suggested targets (`seedGoals()`). An emptied list stays empty; **Restore starting goals** brings back deleted ones by id. Targets, keywords, tags and goals are all editable in the app.
- **Linking is derived, never stored as records.** Like action items, `pointLinks(goals, note, point)` works out on every render which signals a point counts toward, so old notes are linked too (backfill) and edits to keywords re-link everything at once. Order: unlinked by hand (`goalsHidden`) always wins; then linked by hand (`goalsAdded`); then the signal's `#tag` in the point; then keywords, at most 2 keyword matches per point. Entries are `"signalId:pointKey"` (point key as in action items); `saveNote` and `patchNote` prune entries whose point is gone. Keyword syntax: whole words or phrases, `word*` for any ending, `a & b` for both. Compiled matchers are cached per `goals` object (`WeakMap`), so they rebuild only when a goal changes.
- **Evidence, not plans.** A point that is an open action item (`isPending`) is not counted until it is ticked off.
- **The quarter.** `goalQuarter()` = `settings.goalQuarter` if it hasn't ended, else the current quarter, or the next one when the current has 31 days or less left. With `goalBackfill` on (default), notes from before the quarter count too and are shown as "before quarter".
- **Progress.** `goalProgress()` gives, per goal, evidence per signal, % of targets (each signal capped at its target), pace (`done` / `on` ≥ 90% of the elapsed share / `behind` / `upcoming`), last evidence date and `stale` (inside the quarter and 21+ days since evidence or the quarter start). Also evidence per week (week = 7 days from the quarter start) and the before-quarter count.
- **Ratings.** `Goal.ratings["YYYY-MM"]` 1–4. `monthToRate()` asks for a month from its 22nd to the 5th of the next, while it is in the goal quarter and some goal is unrated.
- **Report.** `goalReportText()` writes plain text: overall %, signals met, strongest and behind goals, then each goal with pace, rating trend, signal counts and every evidence point by date and project.

## User research

A single place for user calls (`src/lib/research.ts`), sorted for free on the device: no AI, no network.

- **People and calls are records; feedback is derived.** A `Person` has a free-text `persona` (segment) that groups people. A `Call` belongs to one person and holds bullet `points` plus the `features` it was about. Feedback items are computed from call points on every render (`feedbackItems(data)`), like action items, so changing the rules re-sorts old calls.
- **Free-form notes in, points out.** You write call notes as prose; `saveCall` stores the text as `notes` and the points laid out from it by `splitNotes(notes)`, so tone overrides (keyed by point) and sync work as before. Editing shows `notes` again (or the points, one per line, for a call saved before notes existed). `splitNotes`: one point per line, each line split into sentences at `. ! ?` + space (never inside quotes or after `e.g.`, `vs.`, single letters); `;` always splits and "X, but / although / however Y" splits when both halves have 3+ words; bullets (`•`, `*`, `1.`) are dropped; reporting fillers ("She said that", "They mentioned", "Asha told me") and a trailing period are removed. A tone mark at the start of a line, and `#tags` at its end, apply to every sentence of that line. The call editor runs the same rules for a live preview.
- **Feedback type (tone).** Hand-set wins (`call.tones[pointKey]`, set with `setPointTone`, pruned by `saveCall` when the point is gone). Then a leading mark: `-` pain, `?` ask, `+` love, or `Pain: / Issue: / Ask: / Idea: / Wish: / Love: / Note: …`. Then keywords, checked in order pain → ask → love (so "loves it but it's slow" is pain and "would love X" is an ask); then a sentence ending in `?` (not a quote) is an ask; otherwise `note`. The point key is the lower-cased text without the mark.
- **Features.** A point's own `#tags` file it under those features; otherwise any known feature it names (whole word, any ending: "export" → Export; a multi-word name also matches its last word of 5+ letters: "culling" → Smart culling; names under 3 letters are ignored; matchers cached per names map in a `WeakMap`); otherwise it inherits the call's `features`. Keys are lower-case and hyphenated (`featureKey`), so "Smart culling" and `#smart-culling` are one feature; the first name typed on a call is the display name. Points with no feature go to a "No feature" group.
- **Derivations.** `featureGroups` (per feature: items, tone counts, people, personas, last date; most mentioned first), `personStats` (calls, last call, tone counts, top features), `knownFeatures` / `knownPersonas` for suggestions, `matches` for search, `featureReportText` for **Copy feedback**.
- **Store actions.** `savePerson`, `ensurePerson(name, persona)` (case-insensitive, like `ensureProject`), `deletePerson` (also removes their calls; `restorePerson` brings both back), `saveCall`, `deleteCall` / `restoreCall`, `setPointTone`.

## Links

Notes and calls carry an optional `links: Link[]` (docs, tickets, designs, recordings), stored inside the record, so they sync with it and need no schema change. `src/lib/links.ts`, free and offline:

- **Only web links.** `normalizeUrl` adds `https://` to a bare domain and returns "" for anything that isn't `http(s)` (e.g. `javascript:`), so nothing else is ever rendered as an `<a href>`. `cleanLinks` drops invalid rows and duplicates before saving; an empty list is saved as `undefined`.
- **Kind and label from the URL, nothing fetched.** `linkInfo` recognises Jira (`/browse/KEY-1`, `selectedIssue=`) and Linear issues → the ticket key; GitHub/GitLab issues and PRs → `repo #n`; Google Docs/Sheets/Slides/Forms and Drive; Notion and Confluence pages → the page title from the slug; Figma → the file name; Loom/YouTube/Vimeo/Zoom recordings; Slack threads; Dropbox/Box/SharePoint and `.pdf/.docx/...` files. Anything else → `host/last path part`. A label you type wins; labels are cut to 40 characters.
- **Older calls** kept one `link`; `callLinks(call)` reads it as a "Recording" link, and `saveCall` moves it into `links`.
- **Reports.** `linksText` adds links to the Quarter summary copy (a "Links:" line under each note's points) and to the goal report (after each evidence point).

## Install and offline (PWA)

- `index.html` links `manifest.webmanifest` and `apple-touch-icon.png` and sets the `apple-mobile-web-app-*` meta tags (status bar style `default`, so content never sits under the status bar).
- `main.tsx` registers `sw.js` at `BASE_URL` in production builds only; dev never has a service worker.
- `sw.js` handles same-origin GETs only. Page loads are network first and fall back to the cached shell (`./`), so a deploy is picked up on the next online load. Files under `/assets/` (hashed names) are cache first; other files (icons, manifest) are served from cache and refreshed in the background. Supabase and the Fontshare font are never cached (the sans falls back to `system-ui` offline). Bump `CACHE` in `sw.js` to drop every old cache.
- On iOS the installed app's `localStorage` is separate from Safari's; data arrives by signing in to sync or importing a backup.

## Routing

Hash routing (`#today`, `#calendar`, `#actions`, `#goals`, `#research`, ...) via `useRoute()`. No router dependency, deep links work on static hosting without rewrites.

## Reminders and notifications

`useNotifier` runs every 30 seconds while the app is open:

1. Any reminder past its due time that has not been notified gets a toast (with **Done**) and a browser notification, then `notified: true`.
2. On weekdays, after `settings.nudgeAt`, if there are no notes for today and no nudge has fired today, it shows "What did you work on today?" with an **Add notes** action.

Browser notifications need permission (Reminders view). They only fire while a tab is open; background push would need a service worker and a push server.

## Build and deploy

`npm run build` runs `tsc -b` then `vite build` into `dist/`. Deploy `dist/` to any static host. Installing on a phone and the service worker need HTTPS (or `localhost`). For GitHub Pages under a sub-path, set `base: "/work-tracker/"` in `vite.config.ts`.
