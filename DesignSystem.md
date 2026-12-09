# Design system

Playful and editorial, after [pleurat.com](https://www.pleurat.com/): deep ink and warm cream surfaces, one signature **lime** highlight, General Sans with IBM Plex Mono labels, pill controls, ruled-paper panels and springy motion. Everything is built on shadcn/ui tokens so components and custom UI share one palette.

## Principles

1. **Notes first.** The composer is the largest thing on the Today screen and the primary button on every screen.
2. **Lime means "do this / you are here".** Primary buttons, the active nav item, today's tile and the highlighter marker are lime. Nothing else is.
3. **Colour means project.** Each project owns one palette colour, used for its dot, card top strip, calendar chip and bar segment.
4. **A little bounce.** Hovered things lift and tilt slightly, pressed buttons sink, new things pop in. Never more than one moving thing per action.
5. **Same idea at night.** Dark mode swaps cream for ink; lime and project colours do not change.

## Colour rule

Components use **only** the tokens below (Tailwind classes such as `bg-primary`, `text-primary-text`, `text-sun`, or `var(--lime)`) and the project palette in `src/lib/colors.ts`. No raw hex, `rgb()` or Tailwind named colours (`blue-600`, `orange-400` ...) in components. The one exception is `text-white` on top of project/POC palette colours and the red badge. New colour? Add a token to `src/index.css` and this table first.

## Tokens (`src/index.css`)

### Brand constants (both themes)

| Token | Value | Use |
|---|---|---|
| `--lime` | `#C0EB3A` | Signature highlight: primary fills, marker, active nav, today |
| `--lime-2` | `#E2F79A` | Soft lime: primary hover, ring gradient end |
| `--lime-deep` | `#1A2200` | Text on lime (`--primary-foreground`) |
| `--sun` | `#FFB938` | Warm accent: streak flame |
| `--ink` | `#050711` | Deepest ink: hero card (light), page (dark) |
| `--cream` | `#EFEDE2` | Text on ink (`--hero-foreground`) |

### Illustration (both themes)

Used only by the `DayScene` character. Everything else in the scene (calendars, street, ground, notes) uses the theme tokens.

| Token | Value | Use |
|---|---|---|
| `--skin` | `#E9B48C` | Face, neck, hands |
| `--hair` | `#4A2F1D` | Hair |
| `--jacket` | `#6B8F3A` | Jacket (torso and arms) |
| `--denim` | `#7C95BD` | Jeans |

### Theme tokens

| Token | Light | Dark | Use |
|---|---|---|---|
| `--background` | `#F4F1E8` warm cream | `#050711` ink | Page canvas |
| `--card` / `--popover` | `#FFFDF7` | `#0C0F1E` / `#12162A` | Cards, sidebar, dialogs |
| `--surface` | `#FBF7E6` paper | `#12162A` | Filled zones (points editor, marked calendar days) |
| `--foreground` | `#0F1524` | `#EFEDE2` | Text |
| `--muted-foreground` | `#5F616B` | `#A3A196` | Secondary text, eyebrow labels |
| `--primary` | `var(--lime)` | `var(--lime)` | Primary buttons, active nav, today, selected chips |
| `--primary-foreground` | `#1A2200` | `#1A2200` | Text/icons on lime |
| `--primary-text` | `#4A6B00` | `var(--lime)` | Lime-family colour for **text** (links, today's date, icons). Lime itself is unreadable on cream |
| `--primary-edge` | `#8FB31F` | `#7D9C14` | The "3D" bottom edge under lime buttons, today ring |
| `--secondary` / `--muted` | `#ECE8DB` | `#191D31` | Quiet fills |
| `--accent` | `#EEF8C8` | `#1F2812` | Hover fills, banners |
| `--accent-foreground` | `#2C3D00` | `var(--lime-2)` | Text on accent |
| `--destructive` | `#E5484D` | `#FF6B6B` | Due reminders, missed days, badges |
| `--border` / `--input` | `#E2DDCF` / `#D6D0BF` | `#23273A` / `#31354A` | Hairlines, input borders |
| `--ring` | `#0F1524` | `var(--lime)` | Focus ring |
| `--hero` | `var(--ink)` | `#17160E` warm dark | Quarter hero card |
| `--hero-foreground` | `#EFEDE2` | `#EFEDE2` | Text on hero |
| `--paper-line` | ink 5% | cream 5% | Ruled lines in `.paper` |
| `--radius` | `1rem` | | Base radius; cards `rounded-3xl`, controls `rounded-full` |

### Feedback types (user research)

No new tokens: the four feedback types reuse existing ones. Chips are tinted; bars and dots are solid.

| Type | Chip | Bar / dot | Icon |
|---|---|---|---|
| Pain point | `bg-destructive/10 text-destructive` | `bg-destructive` | Frown |
| Ask | `bg-sun/25 text-foreground` | `bg-sun` | Lightbulb |
| Love | `bg-primary/30 text-foreground` | `bg-primary` | Heart |
| Note | `bg-muted text-muted-foreground` | `bg-muted-foreground/35` (`bg-hero-foreground/35` on the hero) | StickyNote |

A type set by hand gets a faint `ring-current/30` outline.

### Project palette (`src/lib/colors.ts`)

`#2f5bff` blue · `#16a34a` green · `#f97316` orange · `#eab308` yellow · `#8b5cf6` violet · `#ec4899` pink · `#06b6d4` cyan · `#ef4444` red · `#14b8a6` teal · `#64748b` slate (`SLATE`, also the fallback for a missing project)

New projects take the first unused colour. POC avatars take a colour from a hash of the name, so a person keeps the same colour everywhere.

## Typography

- Sans: **General Sans** 400–700 (Fontshare, linked in `index.html`), fallback `system-ui`.
- Mono: **IBM Plex Mono** 400/500 (`@fontsource/ibm-plex-mono`) for eyebrow labels, dates on cards, hero stat labels, shortcuts.
- Headings: weight 600, letter-spacing `-0.025em`. Page title `text-3xl`/`sm:text-4xl` with a lime `.marker` stroke.
- `.eyebrow`: mono, 11px, uppercase, `tracking-[0.12em]`, muted. Used for "This week", "Coming up", "POCs" and the date above the page title.
- Big figures: `text-2xl`–`text-5xl`, sans, animated with `<CountUp>`.
- Inputs are 16px on all screens so iOS does not zoom on focus.

## Utility classes (`src/index.css`)

| Class | What it does |
|---|---|
| `.marker` | Lime highlighter stroke behind the lower half of a word (35% lime in dark) |
| `.btn-pop` | Lime button sitting on a 3px `--primary-edge`; lifts on hover, sinks on press. Built into the default `Button` variant |
| `.paper` | Ruled notebook lines every 40px |
| `.lift` | Spring hover: up 3px with a ±0.4° tilt (alternating) and a soft shadow |
| `.eyebrow` | Mono uppercase label |
| `.hero-glow` | Lime corner glow + fine ruled lines for the hero card |
| `ease-spring`, `animate-rise`, `animate-pop`, `animate-wiggle` | Motion tokens (see Interactions.md) |

## Shape, depth, spacing

- Cards: `rounded-3xl border shadow-sm`; note cards and hero use `.lift`. Note cards have a 6px project-colour strip on top.
- Buttons and chips: `rounded-full`. Primary = lime with the `.btn-pop` edge (no glow shadows).
- Inputs: `rounded-xl`, height 44–48px.
- Spacing: page padding `px-4 sm:px-8`; grid gaps `gap-3` (lists) and `gap-5` (sections).
- Touch targets ≥ 44px for primary controls; icon buttons 32–36px.

## Components

shadcn/ui (in `src/components/ui`): Button, Card, Input, Textarea, Label, Badge, Dialog, Sheet, Popover, Calendar, Tabs, Toggle, ToggleGroup, Accordion, Checkbox, Tooltip, Avatar, Progress, Separator, ScrollArea, Sonner.

App components:

| Component | Built from | Notes |
|---|---|---|
| `NoteComposer` | Button, Popover + Calendar | Project picker, points editor, POC tags, date chip, optional time chips, ghost **Add link** that reveals a **Links** eyebrow (with Remove all) and `LinksInput` |
| `ActionsView` | Card, Checkbox, Button | One card per project (project dot in the header) with open action items as checkbox rows like Reminders, a hover ✕ to remove; a collapsible **Done** card; lime `animate-pop` icon tile in the empty state |
| `PointsEditor` | native inputs | Bullet list editing (see Interactions.md) |
| `PocInput` | native input | Tag input with colour dots and suggestion chips |
| `ProjectPicker` | input + datalist | Recent-project chips, "New project" badge |
| `NoteCard` | Button | Project dot + title, bullets, POC avatars, time, hover actions (Edit, Delete). Each point has a trailing to-do toggle (28px on phones, 24px on desktop): `bg-primary/25` when the point is an action item, muted and hover-revealed otherwise. Open action items show as a `bg-primary/25` pill linking to `#actions` |
| `GoalChips` | – | Small `rounded-full bg-secondary` pills under a note point, a target icon and the goal's short name (title up to the first `,` or `&`), `animate-pop`. Dashed outline instead of a fill while the point is still an open action item |
| `GoalPicker` | Popover, Checkbox | Target toggle next to the to-do toggle on each point (same sizes; `bg-secondary` when linked, hover-revealed otherwise). Opens "Counts toward": goals as eyebrow headings with a checkbox row per signal and its `#tag` in mono |
| `GoalEditor` | Dialog, Input, Textarea | Goal title and description, then one `bg-surface rounded-2xl` box per signal (name, target, `#tag` in mono, keywords). Delete goal in destructive ghost, with Undo |
| `GoalsView` | Card, Accordion, Progress, ToggleGroup | Quarter stepper (one quarter ahead allowed), backfill checkbox, New goal, Copy report. Hero card (`bg-hero hero-glow lift`): % of targets with `CountUp`, then evidence-per-week bars in `bg-hero-foreground/35`, the current week in `bg-primary` ("you are here"), a wider `bg-hero-foreground/15` bar for evidence before the quarter. Rating card on `bg-accent/70`. "Needs attention" row in destructive tint. Goals accordion: title, `Progress` bar, pace pill (Target met = lime, On pace = secondary, Behind = destructive outline, Not started = muted), %. Inside: signals with `count/target`, a thin `Progress`, the evidence timeline (`border-l`, mono date, project dot) and a self-rating row of 1–4 pill toggles (selected = lime) |
| `ResearchView` | Card, Accordion | Hero (`bg-hero hero-glow lift`): people talked to with `CountUp`, calls, personas, feedback count, then **Most mentioned** features as stacked tone bars (tap one to open it) and a tone legend. Toolbar: segmented tabs (By feature / People / Calls; active = lime pill with the edge shadow), pill search field, Add person (outline), Log call (lime). Filter rows of pill chips (active = lime): personas, then feedback types with counts; they scroll sideways on phones. **By feature**: accordion, each feature with people count, last date, a thin `ToneBar`, `ToneCounts` (desktop) and total; inside, persona pills, Copy feedback, and `FeedbackRow`s grouped under tone eyebrows. **People**: eyebrow per persona, grid of `lift` person cards (avatar, role · company, mono call count, tone counts, top 3 features). **Calls**: one card per call: header row of avatar + name/persona (truncates), mono date and the actions (hover-revealed on desktop, always on touch), then the title on its own line, feature chips, then its points and a **Show my notes** disclosure (muted text, opens a `bg-surface rounded-2xl` block of the original notes). Empty state: lime `animate-pop` icon tile, a ruled `.paper` example with the marks |
| `CallEditor` | Dialog, Popover + Calendar, Textarea | Person field (`PickInput`, "New person" badge, recent-people chips), persona field only for a new person, date chip + optional title on one row, features `TagInput`, a ruled `.paper` notes textarea on `bg-surface` (40px line height to match the rules, `field-sizing: content`, min 10rem, max 50dvh), a hint line, then the **Laid out as** preview card (`rounded-2xl border bg-card`, mono eyebrow, tone groups with icon-only `ToneBadge` headings, points with feature chips only where filing differs), `LinksInput` for links. Delete call in destructive ghost, with Undo |
| `PersonEditor` / `PersonProfile` | Dialog | Editor: name (duplicate warning), persona with chips, role and company side by side, contact, about. Profile: avatar, persona pill, contact link, a `bg-surface` stats strip (calls, last call, tone counts, features), Log a call / Edit, and a call-history timeline (`border-l`, lime dots) with each call's feedback rows |
| `ToneButton` / `FeedbackRow` | Popover | Tone chip (labelled, fixed 6.5rem from `sm` so text lines up; on phones a 32px icon-only circle with the label kept for screen readers) that opens "Kind of feedback" (full-width bottom sheet on phones) with the four types and **Guess automatically**. Row: chip beside the point (italic when it's a quote; long words wrap with `overflow-wrap:anywhere` so the page never scrolls sideways), then mono date, person mini-avatar (name never wraps, persona truncates) and feature chips (`Puzzle` icon, `rounded-full border`) |
| `LinkChips` | – | 28px `rounded-full border bg-card` chips: a kind icon in muted (Ticket, GitPullRequest, FileText, FileSpreadsheet, Presentation, PenTool, Video, MessageSquare, Link2), then the label (truncates). Lift 1px and `bg-accent` on hover, `animate-pop` in. Under the points on note cards, at the top of call cards and in the profile's call history |
| `LinksInput` | native inputs, Button | One row per link: a 32px round kind icon (`bg-secondary`, `bg-accent` once the URL is valid), URL and optional label (side by side 3:2 from `sm`, stacked on phones; the label's placeholder is the auto label), ✕. An invalid URL gets a destructive border and a one-line hint. Ghost **Another link** below |
| `MonthCalendar` | Button, Sheet | Project chips per day (desktop) / dots (mobile), day sheet |
| `Alerts` | Button | Due reminder rows and missed-day pills |
| `CountUp` | – | Eased number animation |
| `PocAvatars` | – | Overlapping initials circles with `+N` |
| `BottomSheet` (`bottom-sheet.tsx`) | – | `BOTTOM_SHEET` class string (full width, pinned to the bottom, `rounded-t-3xl`, max 92dvh, scrolls inside, safe-area bottom padding, slide up/down) and `SheetGrabber` (40×6px `bg-muted-foreground/30` pill with a drag-to-close gesture). Used by `Dialog` and `Popover` on phones and by `Sheet side="bottom"` |
| `DayScene` | SVG | Decorative line-art street at the bottom of Today: flip calendars, a character in headphones (sun `--sun` headphone cups, lime header on the calendar he's sitting on), faint parallax buildings in `--muted-foreground`. `aria-hidden` |

## Layout

- **≥ 768px:** fixed 248px sidebar (tilted lime "W" logo, nav pills with the active one in lime, badges, Settings at the bottom) and content column.
- **< 768px:** sidebar hidden; bottom tab bar with 8 items (active icon sits in a 40px lime pill; items can shrink and labels truncate, 10.5px), blur backdrop, safe-area padding; calendar shows dots instead of labels. **Every dialog and dropdown is a bottom sheet** (rule in CLAUDE.md): `DialogContent` switches to the `BOTTOM_SHEET` shape with a grab handle, and `Popover` renders as a Radix Dialog bottom sheet headed by its `title` (same Root/Trigger/Content API, so callers don't branch). Touch targets inside sheets grow (project colour swatches 44px).
- **Today:** `lg` two columns: composer (left, spans two rows) | hero + This week (right), then notes grid, then the full-bleed `DayScene` strip (168px tall).
- **Summary:** KPI row (2 → 4 columns), then projects accordion | POCs list.
- **User research:** hero (stat | most-mentioned bars, stacked on phones), toolbar, filter rows, then the active tab.
- **Goals:** toolbar, hero (stat | weekly bars, stacked on phones), optional rating and attention rows, then the goals accordion in one card.
- Every grid uses `grid-cols-1` on mobile and `min-w-0` on cards so long text truncates instead of widening the page.

## App icon

- **App icon** (`public/apple-touch-icon.png` 180px, `icon-192.png`, `icon-512.png`): the favicon's ink "W" (2.6-unit round stroke) on a **full-bleed** `--lime` square, glyph at ~62% width so it survives maskable-icon safe zones. No rounded corners in the file; iOS and Android apply their own mask. Regenerate them from the favicon design if it changes.
- **Manifest colours** (`public/manifest.webmanifest`, which cannot read CSS variables): `theme_color` = `--ink` (same as the `theme-color` meta tag), `background_color` = light `--background`. Keep them in step with the tokens.

## Dark mode

`.dark` on `<html>`, set by `useThemeClass()` from Settings (System / Light / Dark). Surfaces swap cream for ink; lime, sun and project colours stay. The hero is ink in light mode and a warm dark (`#17160E`) in dark mode so it still stands out from the page.

## Accessibility

- Radix primitives give focus trapping, Escape to close and ARIA roles for dialogs, sheets, popovers and accordions.
- Icon-only buttons have `aria-label`. Calendar days have descriptive labels ("Tue, 1 Dec: Payments revamp").
- Colour is never the only signal: missed days are dashed outlines and the "Add notes" hover text; due reminders say "Due".
- Lime is never used for text on light surfaces; `--primary-text` is used instead.
- `prefers-reduced-motion` disables all animation and transitions, including tilts and wiggles.
