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
- **Reminders**: one-off reminders plus a daily nudge (default 18:00) on workdays with no notes. Browser notifications while the app is open.
- **Quarter summary**: days and time per project, POCs per project, every point grouped by date, POC league table, Jan–Dec or Apr–Mar (FY) quarters, one-click copy as text.
- **Projects**: colour, rename, archive, stats.
- **Backup**: export/import JSON from Settings.

Data is stored in the browser's `localStorage`. See [Architecture.md](./Architecture.md) for how to move it to a backend.

## Docs

- [Architecture.md](./Architecture.md): structure, data model, state, extension points
- [DesignSystem.md](./DesignSystem.md): tokens, type, colour, components, layout rules
- [Interactions.md](./Interactions.md): every interaction, shortcut and animation

## Adding shadcn components

`components.json` is configured, so `npx shadcn@latest add <component>` drops new components into `src/components/ui`.
