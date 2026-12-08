# Work Tracker: rules for Claude

Local-first React 19 + Vite + Tailwind v4 + shadcn/ui app with optional Supabase sync. Read these before changing anything:

- [Architecture.md](Architecture.md): stack, folders, data model, store, sync, keys
- [DesignSystem.md](DesignSystem.md): colour tokens, type, shape, utility classes
- [Interactions.md](Interactions.md): every interaction, shortcut and motion

## Rules

1. **Colours come only from the design system.** Use the tokens in `src/index.css` (Tailwind classes such as `bg-primary`, `text-primary-text`, `bg-hero`, `text-sun`, or `var(--lime)`) and the project palette in `src/lib/colors.ts`. Never write raw hex/`rgb()`/`oklch()` values or Tailwind named colours (`blue-500`, `orange-400` ...) in components. If a new colour is truly needed, add a token to `src/index.css` and document it in DesignSystem.md in the same change.
2. **Update the docs after every change.** Before finishing any change, update the docs it affects:
   - **Architecture.md**: stack, dependencies, folders, data model, state, sync, build or config changes.
   - **DesignSystem.md**: tokens, fonts, components, layout, shape or utility-class changes.
   - **Interactions.md**: any new or changed behaviour, shortcut, flow or motion.
   If a change touches none of them, say so in your summary.
3. **Never commit secrets.** Real Supabase values live only in `.env.local` (git-ignored). Only `.env.example` with empty values is committed. Never put a service-role key in a `VITE_*` variable, since Vite inlines those into the browser bundle.
4. **Dates are local strings** (`YYYY-MM-DD` via `ymd()` / `parseDay()`); never use `toISOString()` for days.
5. **On phones, modals and dropdowns open as bottom sheets.** Below 768px (`useIsMobile`), every dialog, popover, dropdown, picker or settings panel rises from the bottom with a grab handle and drag-down-to-close. Build them from the shared primitives (`Dialog`, `Popover`, `Sheet side="bottom"`), which already do this through `src/components/ui/bottom-sheet.tsx`; never hand-roll a centred modal or floating menu for phones. Give each `PopoverContent` a `title`, since it heads the sheet. If you add a new overlay primitive (Select, DropdownMenu, Command ...), make it switch to the bottom sheet on phones the same way.
6. **Respect reduced motion.** New animations must use the motion tokens (`ease-spring`, `animate-rise`, `animate-pop`, `animate-wiggle`) so the global `prefers-reduced-motion` rule turns them off.

## Commands

- `npm run dev`: dev server
- `npm run build`: type-check + production build (run before calling a change done)
- `npm run lint`: oxlint
