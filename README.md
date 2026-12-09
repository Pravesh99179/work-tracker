# Work Tracker

A notes-first personal work log. Write a project title and a few pointers each day; the app marks your calendar with the projects you touched, nudges you about days you skipped, keeps reminders, and builds a quarter-end summary of projects, POCs and every piece of work you noted.

Built with React 19, TypeScript, Vite, Tailwind CSS v4 and [shadcn/ui](https://ui.shadcn.com).

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build into dist/
npm run preview  # serve the production build
```

## What it does

- **Add notes** (primary action, also on the `N` key): project title, bullet points, optional POCs, optional time.
- **Calendar**: each day is marked automatically with the projects you wrote notes for; missed workdays get a dashed red outline. Tap a day to read or add its notes.
- **Missed-day prompts**: yesterday and any workday in the last two weeks with no notes show at the top, one tap to fill in, ✕ to mark as a day off.
- **Action items**: follow-ups in your notes ("need to…", "send X by Friday", or a point starting with `[ ]`) are collected on the **Actions** tab automatically. Free and offline: no AI, it runs on the device.
- **Links**: attach docs, tickets, designs and recordings to any note or call. The ticket key, doc title or file name is read from the URL on the device (Jira, Linear, GitHub, Google Docs, Notion, Confluence, Figma, Loom...), and links are included in copied reports.
- **User research**: one place for every user call. Log who you talked to (with their persona) and write your notes in your own words; they're laid out into points, each sorted into pain points, asks, love and notes and filed under its features (`#tags` or the call's features), free and on the device. Browse by feature, person or call, filter by persona and type, and copy all feedback on a feature as text.
- **Goals**: quarterly goals with measurable signals and targets (starts with the PD2 design competencies). Every point you log counts toward a goal automatically from keywords or a `#tag`, free and on the device. Monthly self-ratings, a weekly evidence chart, a warning after 3 quiet weeks, and a copyable progress report with the evidence for each goal.
- **Reminders**: one-off reminders plus a daily nudge (default 18:00) on workdays with no notes. Browser notifications while the app is open.
- **Quarter summary**: days and time per project, POCs per project, every point grouped by date, POC league table, Jan–Dec or Apr–Mar (FY) quarters, one-click copy as text.
- **Projects**: colour, rename, archive, stats.
- **Backup**: export/import JSON from Settings.
- **Cloud sync (optional)**: sign in once per browser with your password (email code as fallback) to sync across devices through a free Supabase project.
- **Install on your phone**: add it to your home screen; it opens full-screen and works offline.

Data is stored in the browser's `localStorage`. Cloud sync is off until you configure it.

## Cloud sync (free, optional)

Sync uses [Supabase](https://supabase.com)'s free tier (Postgres, email sign-in, realtime). The free tier pauses a project after a week with no activity; open the dashboard and click **Restore** to wake it.

1. Create a free project at [supabase.com](https://supabase.com).
2. In **SQL Editor**, run [`supabase/schema.sql`](./supabase/schema.sql).
3. In **Authentication → URL Configuration**, set **Site URL** to where the app runs (for example `http://localhost:5173`) and add any other URLs (your deployed site) under **Redirect URLs**.
4. Copy `.env.example` to `.env.local` and fill in **Project URL** and the **anon / publishable key** from **Project Settings → API**. Both are safe to ship in the browser; row-level security keeps each user's rows private.
5. This is a personal app, so the sign-in form never creates accounts. Create yours in **Authentication → Users → Add user** (email + password, tick **Auto confirm**), and turn off **Allow new users to sign up** under **Authentication → Sign In / Providers** so nobody else can register.
6. Restart `npm run dev`, open **Settings** and sign in with that email and password. Already have an account from the old email-link sign-in? Use **Email me a code** once, then **Set or change password**.

**Set up before goals or user research existed?** Run the two `alter table` lines near the top of [`supabase/schema.sql`](./supabase/schema.sql) once, so the table accepts goals, people and calls. Until then notes keep syncing and Settings shows which part needs a database update.

Each browser signs in once and stays signed in. The first sign-in on a device uploads what is already in that browser. Sign in on other devices with the same email and password and the data merges. When you deploy, set the same two variables in your host's build settings.

**Signing in by code (fallback).** If you forget your password, use **Email me a code**. In the app installed on an iPhone home screen, email links open in Safari, so use the code there rather than the link. Supabase's default email only has the link: in **Authentication → Emails → Magic Link**, add the code to the template, for example `<p>Or enter this code: {{ .Token }}</p>`.

The built-in Supabase email sender allows only a few sign-in emails per hour. That is fine for one person; add your own SMTP under **Authentication → Emails** if you hit it.

## Install on your iPhone

Deploy the app first (any static host over HTTPS; see Build and deploy in [Architecture.md](./Architecture.md)). Then on the iPhone, open the site in Safari, tap **Share → Add to Home Screen**. It opens full-screen, without the browser bar, and loads offline.

The installed app has its own storage, separate from Safari. To bring your data across, sign in to sync inside the installed app (with your password), or use Export/Import backup.

## Docs

- [Architecture.md](./Architecture.md): structure, data model, state, extension points
- [DesignSystem.md](./DesignSystem.md): tokens, type, colour, components, layout rules
- [Interactions.md](./Interactions.md): every interaction, shortcut and animation

## Adding shadcn components

`components.json` is configured, so `npx shadcn@latest add <component>` drops new components into `src/components/ui`.
