import { useEffect, useState, type ReactNode } from "react"
import { Bell, CalendarDays, FolderKanban, Home, PieChart, Plus, Settings2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { MONTHS, WEEKDAYS } from "@/lib/dates"
import { missedDays } from "@/lib/insights"
import { useData } from "@/lib/store"
import { cn } from "@/lib/utils"
import { useComposer } from "@/components/notes/composer-context"
import { useNow } from "@/hooks/use-now"
import type { Route } from "@/hooks/use-route"
import { SettingsDialog } from "./settings-dialog"

const NAV: { route: Route; label: string; short: string; icon: typeof Home }[] = [
  { route: "today", label: "Today", short: "Today", icon: Home },
  { route: "calendar", label: "Calendar", short: "Calendar", icon: CalendarDays },
  { route: "summary", label: "Quarter summary", short: "Summary", icon: PieChart },
  { route: "projects", label: "Projects", short: "Projects", icon: FolderKanban },
  { route: "reminders", label: "Reminders", short: "Reminders", icon: Bell },
]

const TITLES: Record<Route, string> = { today: "", calendar: "Calendar", summary: "Quarter summary", projects: "Projects", reminders: "Reminders" }

export function AppShell({ route, children }: { route: Route; children: ReactNode }) {
  const data = useData()
  const now = useNow()
  const { open } = useComposer()
  const [settings, setSettings] = useState(false)
  const due = Object.values(data.reminders).filter((r) => !r.done && new Date(r.due) <= now).length
  const missed = missedDays(data).length
  const badge = (r: Route) => (r === "today" ? missed : r === "reminders" ? due : 0)
  const h = now.getHours()
  const greeting = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"

  /* Keyboard: N opens the composer anywhere (except while typing). */
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const el = document.activeElement as HTMLElement | null
      const typing = el && (/INPUT|TEXTAREA|SELECT/.test(el.tagName) || el.isContentEditable)
      if ((e.key === "n" || e.key === "N") && !e.metaKey && !e.ctrlKey && !e.altKey && !typing && !document.querySelector("[role=dialog]")) {
        e.preventDefault()
        open()
      }
    }
    window.addEventListener("keydown", on)
    return () => window.removeEventListener("keydown", on)
  }, [open])

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[248px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-1 border-r bg-card px-3 py-6 md:flex">
        <div className="flex items-center gap-2.5 px-3 pb-6 text-lg font-semibold">
          <span className="grid size-8 place-items-center rounded-xl bg-gradient-to-br from-blue-600 to-violet-500 text-sm text-white shadow-md shadow-blue-600/30">W</span>
          Work tracker
        </div>
        {NAV.map(({ route: r, label, icon: Icon }) => (
          <a key={r} href={`#${r}`} className={cn("flex h-11 items-center gap-3 rounded-xl px-3 font-medium text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground", route === r && "bg-accent text-accent-foreground")}>
            <Icon className="size-[18px]" />
            {label}
            {badge(r) > 0 && <span className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-destructive px-1.5 text-[11px] font-semibold text-white">{badge(r)}</span>}
          </a>
        ))}
        <button onClick={() => setSettings(true)} className="mt-auto flex h-11 items-center gap-3 rounded-xl px-3 font-medium text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground">
          <Settings2 className="size-[18px]" /> Settings
        </button>
      </aside>

      <div className="min-w-0">
        <header className="flex flex-wrap items-center gap-4 px-4 pt-6 pb-4 sm:px-8 sm:pt-8">
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-semibold sm:text-3xl">{TITLES[route] || greeting}</h1>
            <p className="text-sm text-muted-foreground">
              {WEEKDAYS[now.getDay()]}, {now.getDate()} {MONTHS[now.getMonth()]} {now.getFullYear()}
            </p>
          </div>
          <Button variant="ghost" size="icon" className="rounded-full md:hidden" aria-label="Settings" onClick={() => setSettings(true)}>
            <Settings2 />
          </Button>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button size="lg" className="rounded-full px-5 shadow-lg shadow-primary/30 transition-transform hover:-translate-y-0.5 active:scale-[.97]" onClick={() => open()}>
                <Plus /> <span className="max-sm:hidden">Add notes</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              Press <kbd className="font-semibold">N</kbd>
            </TooltipContent>
          </Tooltip>
        </header>
        <main key={route} className="animate-rise space-y-5 px-4 pb-28 sm:px-8 md:pb-12">
          {children}
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t bg-card/90 px-1 pt-1 pb-[max(6px,env(safe-area-inset-bottom))] backdrop-blur-lg md:hidden">
        {NAV.map(({ route: r, short, icon: Icon }) => (
          <a key={r} href={`#${r}`} className={cn("relative flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] text-muted-foreground transition-colors", route === r && "text-primary")}>
            <Icon className={cn("size-5 transition-transform", route === r && "-translate-y-0.5")} />
            {short}
            {badge(r) > 0 && <span className="absolute top-1.5 left-[calc(50%+6px)] size-2 rounded-full bg-destructive" />}
          </a>
        ))}
      </nav>
      <SettingsDialog open={settings} onOpenChange={setSettings} />
    </div>
  )
}
