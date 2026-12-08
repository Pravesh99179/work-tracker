# Design system

The look follows modern Framer SaaS templates: soft grey canvas, white rounded cards, one dark "hero" card with a dotted grid and blue glow, pill-shaped controls, and vivid colour coding for projects. Everything is built on shadcn/ui tokens so components and custom UI share one palette.

## Principles

1. **Notes first.** The composer is the largest thing on the Today screen and the primary button on every screen.
2. **Colour means project.** Each project owns one palette colour, used for its dot, calendar chip, bar segment and card strip. The UI chrome itself stays neutral and blue.
3. **Calm surfaces, one moment of drama.** Cards are white and quiet; only the quarter hero card is dark.
4. **Same idea at night.** Dark mode keeps the layout and swaps surface values; project colours do not change.

## Tokens (`src/index.css`)

All colours are CSS variables in OKLCH, mapped into Tailwind through `@theme inline`.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--background` | `oklch(0.975 0.004 265)` soft grey | `oklch(0.15 0.01 265)` | Page canvas |
| `--card` | white | `oklch(0.19 0.012 265)` | Cards, sidebar, sheets |
| `--surface` | `oklch(0.955 0.006 265)` | `oklch(0.19 0.012 265)` | Filled zones inside cards (points editor, marked calendar days) |
| `--foreground` | `oklch(0.18 0.02 265)` | `oklch(0.96 0.005 265)` | Text |
| `--muted-foreground` | `oklch(0.5 0.02 265)` | `oklch(0.7 0.015 265)` | Secondary text, labels |
| `--primary` | `oklch(0.55 0.23 264)` electric blue (#2f5bff) | `oklch(0.68 0.17 264)` | Primary buttons, focus ring, today marker, active nav |
| `--accent` | `oklch(0.94 0.03 264)` | `oklch(0.28 0.05 264)` | Hover fills, selected chips, active nav background |
| `--destructive` | `oklch(0.58 0.22 27)` | `oklch(0.7 0.18 25)` | Due reminders, missed-day outlines, badges |
| `--border` / `--input` | `oklch(0.915 …)` / `oklch(0.9 …)` | `oklch(0.28 …)` / `oklch(0.32 …)` | Hairlines, input borders |
| `--hero` | `oklch(0.17 0.04 270)` | `oklch(0.12 0.03 270)` | Quarter hero card |
| `--radius` | `0.875rem` (14px) | | Base radius; cards use `rounded-3xl`, controls `rounded-full` |

### Project palette (`src/lib/colors.ts`)

`#2f5bff` blue · `#16a34a` green · `#f97316` orange · `#eab308` yellow · `#8b5cf6` violet · `#ec4899` pink · `#06b6d4` cyan · `#ef4444` red · `#14b8a6` teal · `#64748b` slate

New projects take the first unused colour. POC avatars take a colour from a hash of the name, so a person keeps the same colour everywhere.

## Typography

- Family: **Geist Variable** (`@fontsource-variable/geist`), fallback `system-ui`.
- Headings: weight 600, letter-spacing `-0.02em`.
- Scale: page title `text-2xl`/`sm:text-3xl` · card title `text-lg`–`text-2xl` · body `text-[15px]`–`text-base` · meta `text-xs`/`text-sm` muted.
- Big figures (hero, KPI cards): `text-3xl`–`text-5xl`, `tabular-nums`, animated with `<CountUp>`.
- Inputs are 16px on all screens so iOS does not zoom on focus.

## Shape, depth, spacing

- Cards: `rounded-3xl border shadow-sm`, hover `-translate-y-0.5 shadow-md`.
- Buttons and chips: `rounded-full`. Primary buttons carry a soft blue shadow `shadow-primary/25–30`.
- Inputs: `rounded-xl`, height 44–48px, focus ring `ring-[3px] ring-ring/20`.
- Spacing: page padding `px-4 sm:px-8`; grid gaps `gap-3` (lists) and `gap-5` (sections).
- Touch targets ≥ 44px for primary controls; icon buttons 32–36px with spacing between.

## Components

shadcn/ui (in `src/components/ui`): Button, Card, Input, Textarea, Label, Badge, Dialog, Sheet, Popover, Calendar, Tabs, Toggle, ToggleGroup, Accordion, Checkbox, Tooltip, Avatar, Progress, Separator, ScrollArea, Sonner.

App components:

| Component | Built from | Notes |
|---|---|---|
| `NoteComposer` | Button, Popover + Calendar | Project picker, points editor, POC tags, date chip, optional time chips |
| `PointsEditor` | native inputs | Bullet list editing (see Interactions.md) |
| `PocInput` | native input | Tag input with colour dots and suggestion chips |
| `ProjectPicker` | input + datalist | Recent-project chips, "New project" badge |
| `NoteCard` | Button | Project dot + title, bullets, POC avatars, time, hover actions |
| `MonthCalendar` | Button, Sheet | Project chips per day (desktop) / dots (mobile), day sheet |
| `Alerts` | Button | Due reminder rows and missed-day pills |
| `CountUp` | – | Eased number animation |
| `PocAvatars` | – | Overlapping initials circles with `+N` |

## Layout

- **≥ 768px:** fixed 248px sidebar (nav with badges, Settings at the bottom) and content column.
- **< 768px:** sidebar hidden; bottom tab bar with 5 items, blur backdrop, safe-area padding; dialogs become bottom sheets; calendar shows dots instead of labels.
- **Today:** `lg` two columns: composer (left, spans two rows) | hero + This week (right), then notes grid.
- **Summary:** KPI row (2 → 4 columns), then projects accordion | POCs list.
- Every grid uses `grid-cols-1` on mobile and `min-w-0` on cards so long text truncates instead of widening the page.

## Dark mode

`.dark` on `<html>`, set by `useThemeClass()` from Settings (System / Light / Dark). Only surface tokens change; the hero stays dark in both modes.

## Accessibility

- Radix primitives give focus trapping, Escape to close and ARIA roles for dialogs, sheets, popovers and accordions.
- Icon-only buttons have `aria-label`. Calendar days have descriptive labels ("Tue, 1 Dec: Payments revamp").
- Colour is never the only signal: missed days are dashed outlines and the "Add notes" hover text; due reminders say "Due".
- `prefers-reduced-motion` disables all animation and transitions.
