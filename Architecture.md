# Architecture

Work Tracker is a client-only single-page app. There is no server: all data lives in the browser and the app works offline once loaded.

## Stack

| Layer | Choice | Why |
|---|---|---|
| UI | React 19 + TypeScript | Typed components, `useSyncExternalStore` for a dependency-free store |
| Build | Vite | Fast dev server, simple static output for any host (GitHub Pages, Vercel, Netlify) |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`) | Tokens as CSS variables, utility classes, no config file |
| Components | shadcn/ui (new-york style, Radix primitives) | Accessible dialogs, sheets, popovers, accordions, toggles; code lives in the repo |
| Icons | lucide-react | Matches shadcn |
| Dates | Native `Date` + `src/lib/dates.ts` | Local-day strings only; no timezone library needed |
| Toasts | sonner | Undo actions and reminder alerts |

## Folder structure

```
src/
  main.tsx                 Entry: fonts, global CSS, <App/>
  App.tsx                  Providers (tooltip, composer, toaster) + view switch
  index.css                Tailwind import, design tokens (light + dark), keyframes
  lib/
    types.ts               Data model (Project, Note, Reminder, Settings, AppData)
    store.ts               Local-first store: state, persistence, actions
    insights.ts            Pure derivations: notes by day, missed days, streak, quarter summary, copy text
    dates.ts               Local date helpers, quarter maths (Jan or Apr start)
    colors.ts              Project palette, POC colours, initials
    utils.ts               cn() class merge helper
  hooks/
    use-route.ts           Hash routing (#today, #calendar, #summary, #projects, #reminders)
    use-notifier.ts        30-second loop: due reminders + daily nudge -> toast + browser notification
    use-theme.ts           Applies .dark from settings (system / light / dark)
    use-now.ts             Minute ticker so "due" states refresh
    use-mobile.ts          Breakpoint hook (768px)
  components/
    ui/                    shadcn/ui components (generated code, edit freely)
    layout/                AppShell (sidebar, header, bottom tab bar), SettingsDialog
    notes/                 NoteComposer, PointsEditor, PocInput, ProjectPicker, NoteCard, ComposerProvider
    calendar/              MonthCalendar with day Sheet
    shared/                Alerts, CountUp, PocAvatars, ProjectDot
  views/                   TodayView, CalendarView, SummaryView, ProjectsView, RemindersView
```

## Data model

```ts
Project  { id, name, color, archived, createdAt }
Note     { id, projectId, date: "YYYY-MM-DD", points: string[], pocs: string[], minutes?: number, createdAt, updatedAt }
Reminder { id, text, due: "YYYY-MM-DDTHH:mm", projectId?, done, notified? }
Settings { quarterStartMonth: 0 | 3, daysOff: string[], nudgeAt: "HH:mm" | "", theme }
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

### Moving to a backend

The store is the only module that touches storage. To sync across devices:

1. Replace `load()` with an initial fetch and `persist()` with per-entity API calls (or a sync library such as Supabase, Firebase, or a REST API).
2. Keep the action signatures; views do not change.
3. Notes are already one record per item with `updatedAt`, which suits last-write-wins sync.

## Routing

Hash routing (`#today`, `#calendar`, ...) via `useRoute()`. No router dependency, deep links work on static hosting without rewrites.

## Reminders and notifications

`useNotifier` runs every 30 seconds while the app is open:

1. Any reminder past its due time that has not been notified gets a toast (with **Done**) and a browser notification, then `notified: true`.
2. On weekdays, after `settings.nudgeAt`, if there are no notes for today and no nudge has fired today, it shows "What did you work on today?" with an **Add notes** action.

Browser notifications need permission (Reminders view). They only fire while a tab is open; background push would need a service worker and a push server.

## Build and deploy

`npm run build` runs `tsc -b` then `vite build` into `dist/`. Deploy `dist/` to any static host. For GitHub Pages under a sub-path, set `base: "/work-tracker/"` in `vite.config.ts`.
