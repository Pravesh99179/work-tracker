# Interactions

Every interaction in the app, where it lives, and how it behaves.

## Global

| Interaction | Behaviour |
|---|---|
| **Add notes** button (header, every view) | Opens the composer dialog for today. On phones the dialog rises as a bottom sheet. |
| **Bottom sheets (phones, < 768px)** | Every dialog (composer, Settings), every dropdown/popover (date picker, project colour) and the calendar day panel slide up from the bottom, full width, with a grab handle. **Drag the handle down** to move the sheet with your finger: let go past ~96px, or flick, to close; otherwise it springs back. Tapping the dimmed backdrop, the ✕ or `Escape` also closes. Dropdowns as sheets get a title ("Pick a day", "Project colour"). A sheet opened from inside another (the date picker in the composer) stacks on top and closes on its own. The project-title suggestions stay the browser's native list. |
| **`N` key** | Opens the composer, unless you are typing in a field or another dialog is open. Tooltip on the button shows the shortcut. |
| **Navigation** | Sidebar (desktop) or bottom tab bar (phone). Uses the URL hash, so `#calendar` etc. can be bookmarked. Switching views fades the content up. |
| **User research** (sidebar / **Research** tab) | See [User research](#user-research). |
| **Badges** | Red count on Today = missed workdays; on Reminders = due reminders; on Goals = goals with no evidence for 3+ weeks in the goal quarter. On phones, a red dot. |
| **Toasts** | Bottom centre. Save confirmations, Undo after deletes, reminder alerts with **Done**, the daily nudge with **Add notes**. |
| **Settings** (sidebar / gear on phone) | Theme (System/Light/Dark), quarter start (Jan / Apr), **Find action items automatically** (on by default), sync sign-in (password, or email code as fallback) and Set password, Export backup (downloads JSON), Import backup. |
| **Install** | Safari **Share → Add to Home Screen** (or the browser's install prompt on Android/desktop) adds the lime "W" icon. The installed app opens full-screen on Today and loads offline after the first visit. |

## Adding notes (primary flow)

1. **Project title.** Type a title, or tap one of the recent-project chips under the field. A title that doesn't exist yet shows a "New project" badge and is created on save. A known title shows its colour dot inside the field.
2. **Points.** A bullet list that behaves like a notes app:
   - `Enter` adds a new bullet below (ignored on an empty bullet).
   - `Backspace` on an empty bullet deletes it and moves up.
   - `↑` / `↓` move between bullets.
   - Pasting several lines creates one bullet per line, stripping `-`, `*`, `•` and `1.` prefixes.
   - The bullet dot grows and turns lime once it has text.
3. **POCs.** Type a name and press `Enter` or `,` to make a tag. `Backspace` in the empty field removes the last tag. Leaving the field adds what you typed. Dashed suggestion chips show people from past notes, most frequent first; tap to add.
4. **Date.** The date chip shows "Today". Tap it for a calendar popover; future days are disabled.
5. **Time (optional).** "Add time (optional)" reveals preset chips: 15m, 30m, 1h, 2h, 4h, 8h. ✕ removes the time.
6. **Links (optional).** **Add link** reveals link rows: paste a doc, ticket, design or recording URL (a bare `acme.com/spec` works too). `Enter` in a URL adds the next row; pasting several URLs at once makes one row each. The kind icon and a label appear on their own (Jira/Linear `PAY-482`, GitHub `web #42`, Notion/Confluence page titles, Figma file names, Google Doc/Sheet/Slides); type your own label to override. Something that isn't a web link turns red and isn't saved. ✕ removes a row, **Remove all** hides the section.
7. **Save.** The **Save note** button (or `Ctrl/⌘ + Enter` in a bullet) saves, shows a toast like "Added to today · Payments revamp · 3 points", and clears the points for the next note. Save stays disabled until there is a title and at least one point.

Saving a note **marks the calendar automatically**: the day shows that project's chip and the week strip and heatmap counts update instantly.

## Sync sign-in

You sign in once per browser (the session is remembered and refreshes itself). The app is personal: the form never creates an account.

- **Password (default):** email + password, then **Sign in**. The fields use `username` / `current-password` autocomplete, so iCloud Keychain or the browser's password manager can fill both. A wrong password shows an error toast.
- **No password yet, or forgot it? Email me a code** switches to the email-code flow: enter your email, tap **Email code**, then type the code (numbers only, iOS offers it from Mail via one-time-code autofill) and tap **Verify**, or open the link in the same browser. A wrong or expired code shows an error toast. **Back to password sign-in** returns.
- Signed in: email, sync state, **Sync now**, **Sign out**, and **Set or change password**, which opens an inline new-password field (8+ characters, `new-password` autocomplete so the password manager offers to save it). Saving shows a toast.

## Today view

- **Composer card** is the first thing on the page.
- **Quarter hero**: active days, projects, POCs and streak count up on load; the ring fills to show how much of the quarter has passed, with days left in the middle.
- **This week**: seven day tiles with project dots. Tap a past day or today to add notes for it.
- **Coming up**: next three open reminders.
- **Today's notes** (or Recent notes before you add any today) as cards.
- **Day scene** (bottom of the page, decorative): a character in headphones sits on **today's** calendar listening to music (head nods, eyes closed, notes float up). All day he loops: hop down, stroll, stretch, walk back, sit and listen again. Calendars ahead show a "?" cover. **Only when the real date changes** does he walk to the next calendar, reach up and flip its cover to reveal the new date, then sit on it; the street pans with him and the lime header moves to the new day. This happens at midnight if the app is open, or once on the first visit of a new day (the scene opens on yesterday's calendar and flips to today; the last day shown is kept in `localStorage["work-tracker:scene-day"]`). The sun crosses the sky from 06:00 to 18:00 and the moon and stars come out at night, following the real clock.

## Missed days and nudges

- The **missed-days banner** appears on every view when a workday in the last 14 days has no notes. It says "You haven't added notes for yesterday" when yesterday is one of them.
- Tap a day pill to open the composer for that date. Tap ✕ on the pill to mark it as a day off; it stops counting as missed and does not break your streak.
- The **daily nudge** fires once per workday after the nudge time (default 18:00) if today has no notes: toast + browser notification, both with **Add notes**. Change the time or turn it off in Reminders.

## Note cards

- Hover (desktop) reveals Edit and Delete; on touch screens they are always visible.
- Under each point, small **goal chips** show which goals it counts toward. A dashed chip means the point is still an open action item and counts once it's done.
- Each point has a **target toggle** (before the to-do toggle): filled when the point is linked, hover-revealed otherwise (always visible on touch). Tap it for **Counts toward**, a checklist of every goal's signals (a bottom sheet on phones). Ticking links the point by hand; unticking removes a wrong match and keeps it off, even if a keyword or #tag would match.
- Each point has a to-do toggle on the right. On an action item it shows as a lime circle (a check once done); on other points it is muted, appears on hover on desktop and is always visible on touch. Tap it to mark a point as an action item or take it off the list.
- **Links** show as chips under the points (icon + label); tap one to open it in a new tab.
- Open action items show as a lime pill ("2 action items") that opens the Actions tab.
- **Edit** opens the composer pre-filled; **Update note** saves.
- **Delete** removes immediately and shows a toast with **Undo**.
- Cards lift slightly on hover and fade up when they appear.

## Calendar view

- Month grid, Monday first. Prev / Today / Next buttons.
- Each day shows coloured chips with project names (up to three, then "+N more") and logged time if any. On phones, coloured dots.
- Today has a lime-edge ring and its date sits in a lime circle. Missed workdays have a dashed red outline and an "Add notes" hint on hover. Future days are dimmed.
- **Tap a day** to open the day panel (right-side sheet on desktop, bottom sheet on phones) with that day's notes and **Add notes for this day**.
- Legend below lists this month's projects.
- **All notes** below the calendar: search across project names, points and POCs; filter chips by project (tap again to clear).

## Action items

- **Found automatically, for free.** After you save, points that read like a follow-up become action items: "Need to send the estimate to Priya", "Will share the notes tomorrow", "Waiting on design sign-off", "Send deck by Friday", "Check logs for 500s". Done work ("Sent the deck", "Fixed the bug") doesn't count. It runs on the device, so it works offline and costs nothing. Turn it off under **Settings → Find action items automatically**.
- **Mark by hand.** Start a point with `[ ]`, `TODO`, `To do:`, `Action:` or `Follow-up:`, or tap the to-do toggle on a point in a note card. Hand-marked points count even with automatic detection off.
- The **Actions** tab (between Calendar and Summary) lists open items, one card per project, newest notes first.
- Tick the checkbox to mark one done; it moves to the **Done** card (collapsed, **Show N** to expand). Unticking brings it back.
- **✕** (on hover on desktop, always on touch) removes a wrong item; it stays off even if you edit and save the note again. The to-do toggle on the note card brings it back.
- The line under each item ("from notes on Mon 7 Dec") opens the source note in the composer.
- Empty state gives an example point and how to mark one by hand.

## Goals

- **Starts with your framework.** The Goals tab (between Actions and Summary) opens with the 10 PD2 design competencies, two measurable signals each, and suggested targets. Everything is editable.
- **Linked automatically, for free.** Every point you save is checked against each signal: write its **#tag** ("Fixed misaligned spacing on export, verified on staging #debt") or use one of its keywords ("Customer call with Acme", "Decided to drop bulk edit, trade-off: speed"). A point links to at most two signals by keywords; #tags and hand links have no limit. It runs on the device, offline. Older notes are linked too.
- **Evidence, not plans.** "Need to interview 3 users #customer" shows a dashed chip and counts once you tick it off on the Actions tab.
- **Quarter stepper** ‹ Q1 2027 › goes up to one quarter ahead. Stepping to the current or next quarter makes it the **goal quarter** (the badge and rating prompts follow it); earlier quarters are view-only. In a quarter's last month the next quarter is picked by default.
- **Count notes from before the quarter** (on by default) includes earlier notes, marked "(before quarter)" and shown as a separate "Before" bar.
- **Hero**: % of targets reached (counts up), signals met, pieces of evidence, how much of the quarter has gone, and a bar per week (this week in lime).
- **How did {month} go?** From the 22nd of a month to the 5th of the next, a card asks for a 1–4 self-rating per goal (1 Not yet · 2 Emerging · 3 Consistent · 4 Beyond), and a banner on the other tabs links here with **Rate now**. Tap the selected number again to clear it.
- **Needs attention** lists goals that are behind pace or have had no evidence for 3+ weeks.
- **Goals accordion**: each goal shows a progress bar, its pace (Target met / On pace / Behind / Not started) and %. Open it for the description, each signal's `count/target` and evidence by date (tap a line to open the note; **✕** says it doesn't count), the three months' self-ratings (future months disabled) and **Edit goal and signals**.
- **New goal / Edit goal** opens a dialog (bottom sheet on phones): title, what good looks like, and signals with a name, target, #tag and comma-separated keywords (`word*` matches any ending, `a & b` needs both). Saving re-links all notes at once. **Delete goal** shows Undo. **Restore starting goals** appears when any were deleted.
- **Copy report** copies plain text for an appraisal: overall %, strongest and behind goals, then each goal with pace, rating trend, signal counts and every evidence point with date, project and the note's links.

## User research

A single repository for user calls: who you talked to, their persona, and what they said about each feature. Everything is sorted on the device, offline and free.

- **Log call** opens a dialog (bottom sheet on phones):
  1. **Person.** Type a name or tap a recent person. A new name shows a "New person" badge and a **Persona** field (with chips for personas you already use); the person is created on save.
  2. **Day** chip (calendar, no future days) and an optional **title** ("Onboarding interview").
  3. **Features discussed.** Tag input: `Enter` or `,` adds, `Backspace` removes the last, dashed chips suggest features from past calls.
  4. **Notes.** Write the call in your own words, as paragraphs or lines (the box grows with the text, up to half the screen). The app lays them out: each sentence becomes a point, quotes stay whole, "loves the export but the settings are confusing" becomes two points, and "She said that…" style fillers are dropped. Each point gets a type from its words ("confusing", "takes a whole evening" → pain; "would love", "wants a", a question → ask; "loved", "easy" → love; anything else → note). Start a line with `-` pain, `?` ask, `+` love (or `Pain:` / `Ask:` / `Idea:` / `Love:` / `Note:`) to decide for every sentence on it. A sentence that names a feature you've used ("the export", "culling") is filed there; end a line with `#feature` to file the whole line; the rest go under the call's features. **Laid out as N points** under the box previews the result live, grouped by type, with a feature chip only where a point goes somewhere other than the call's features. `Ctrl/⌘ + Enter` saves. A quoted point shows in italics.
  5. Optional **links** (recordings, docs, tickets), the same rows as in the note composer. **Save call** (or `Ctrl/⌘ + Enter`) shows a toast. Editing adds **Delete call**, with Undo.
- **Hero**: people talked to (counts up), calls, personas, feedback count, calls in the last 30 days and the last call. **Most mentioned** shows the top five features as stacked bars (pain / ask / love / note); tap one to jump to it in By feature.
- **Tabs**: By feature · People · Calls. **Search** matches names, personas, companies, titles, features and feedback. **Persona chips** filter every tab (tap again to clear; "No persona" appears when some people have none). **Type chips** (Pain points / Asks / Love / Notes, with counts) filter By feature and Calls.
- **By feature**: one row per feature, most mentioned first, with people count, last date and a type bar. Open it for the personas involved, **Copy feedback** (plain text: the feature, how many people and personas, the date range, then each type with date, person, persona, company and the point) and the feedback grouped by type. "No feature" collects points without one.
- **Feedback rows**: tap the type chip to correct it (**Kind of feedback**: Pain point / Ask / Love / Note / **Guess automatically**); a hand-set type keeps a faint outline and survives edits to the point's mark. Tap the text to open the call; tap the person to open their profile.
- **People**: grouped by persona; each card shows role and company, number of calls, last call, type counts and top features. Tap for the **profile**: persona, contact (emails, phone numbers and links are tappable), about, stats, **Log a call with {name}**, **Edit**, and the call history with every point.
- **Add person / Edit**: name (warns about a duplicate), persona, role, company, contact, about. **Delete** also removes their calls and offers Undo for both.
- **Calls**: newest first; hover (always on touch) shows the recording link, Edit and Delete (with Undo). Links show as chips at the top of each call. **Show my notes** under a call (also in the person profile) opens the notes exactly as you wrote them.
- Empty state explains the idea with an example and offers **Log your first call** and **Add a person**.

## Quarter summary

- **Quarter stepper** ‹ Q4 2026 › moves between quarters (can't go past the current one).
- **Jan–Dec / Apr–Mar (FY)** toggle switches how quarters are counted, everywhere in the app.
- **KPI cards**: projects, active days, POCs, pieces of work (points), with a one-line insight each; numbers count up.
- **Where your days went**: a stacked bar of active days per project, then an accordion. Opening a project shows its POCs (with how many notes each) and a timeline of every point by date. Several can be open at once.
- **POCs**: each person, the projects you worked on together and the number of days.
- **Copy summary** copies a plain-text report (projects with days, time, POCs, every point and each note's links) for appraisal docs or emails.

## Projects view

- One card per project with a colour strip, Active/Archived badge, last worked date, days this quarter, days all time, logged time, POC avatars.
- Tap the colour square to pick a new colour from the palette.
- **Rename** turns the title into an input: `Enter` saves, `Escape` cancels.
- **Archive** hides the project from recent chips and filters (it reappears if you type its title again). **Add notes** opens the composer with the project filled in.

## Reminders view

- Checkbox marks done (line-through); delete shows **Undo**.
- Due reminders turn red and also show in the top banner with **Mark done**.
- New reminder form with quick presets: **Tomorrow 9:00**, **Friday 17:00**, **Before quarter end** (3 days before; fills a suggested text).
- **Daily nudge** time picker and on/off.
- **Turn on browser notifications** asks the browser for permission; shows the current state.

## Motion

Easing tokens: `--ease-spring` `cubic-bezier(.34,1.56,.64,1)` (slight overshoot, the "playful" feel) and `--ease-out-soft` `cubic-bezier(.22,1,.36,1)`.

| Element | Motion |
|---|---|
| View change, cards, alerts | `rise`: 12px fade-up from 98% scale, 450ms, spring |
| Primary (lime) buttons | `.btn-pop`: lift 2px on hover with a taller edge, sink 2px on press |
| Note cards, hero | `.lift`: up 3px and tilt ±0.4° (alternating cards) on hover |
| Sidebar nav | Hovered item slides right 4px; active item is a lime pill |
| Logo | Wiggles on hover |
| This-week tiles, calendar days | Lift on hover (calendar days also tilt -1°) |
| Missed-day pills | Lift and tilt -2° on hover |
| Streak flame, missed-days icon | Wiggle once when shown |
| Badges, selected time chip, Actions empty-state icon | `pop`: scale in from 60% |
| Action items | `rise` when they appear, line-through when done |
| Goal chips | `pop` when a point gets linked |
| Research | Feedback rows, person cards and call cards `rise`; person cards `.lift`; type chips lift 1px on hover; feature tags `pop` when added; tone and most-mentioned bars animate width (700ms); the empty-state icon `pop`s |
| Goal progress bars, weekly bars | Width/height transition, 700ms (`Progress` uses its own transition) |
| Bullet dot in points editor | Grows and turns lime once the point has text |
| KPI and hero numbers | Count up from the previous value, 700ms cubic ease-out |
| Quarter ring | Lime gradient stroke, offset transition 1s |
| Stacked bar segments | Width transition, 700ms |
| Dialogs, sheets, popovers | Radix + tw-animate fade/zoom/slide on desktop; on phones they slide up from the bottom (300ms) |
| Bottom-sheet drag | Follows the finger; springs back (350ms `--ease-spring`) or slides away (200ms `--ease-out-soft`) and closes |
| POC tags | Zoom in when added |
| Day scene | Two JS timelines on `requestAnimationFrame` (`routine` loops all day, `move` runs once per date change; see `buildScene` in `day-scene.tsx`): walk cycle, spring-like hops, calendar page flip around its binding, parallax street at 45% speed. Runs only while on screen; with reduced motion it shows one still frame (sitting on today) |

All motion is disabled when the OS asks for reduced motion (the day scene checks `prefers-reduced-motion` itself, because it is driven by JavaScript rather than CSS).
