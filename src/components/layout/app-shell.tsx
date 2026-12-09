import { useEffect, useMemo, useState, type ReactNode } from "react"
import { Bell, CalendarDays, FolderKanban, Home, ListTodo, MessagesSquare, PieChart, Plus, Settings2, Target } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { MONTHS, WEEKDAYS } from "@/lib/dates"
import { goalProgress, goalQuarter } from "@/lib/goals"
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
  { route: "actions", label: "Action items", short: "Actions", icon: ListTodo },
  { route: "goals", label: "Goals", short: "Goals", icon: Target },
  { route: "research", label: "User research", short: "Research", icon: MessagesSquare },
  { route: "summary", label: "Quarter summary", short: "Summary", icon: PieChart },
  { route: "projects", label: "Projects", short: "Projects", icon: FolderKanban },
  { route: "reminders", label: "Reminders", short: "Reminders", icon: Bell },
]

const TITLES: Record<Route, string> = { today: "", calendar: "Calendar", actions: "Action items", goals: "Goals", research: "User research", summary: "Quarter summary", projects: "Projects", reminders: "Reminders" }

export function AppShell({ route, children }: { route: Route; children: ReactNode }) {
  const data = useData()
  const now = useNow()
  const { open } = useComposer()
  const [settings, setSettings] = useState(false)
  const due = Object.values(data.reminders).filter((r) => !r.done && new Date(r.due) <= now).length
  const missed = missedDays(data).length
  const stale = useMemo(() => goalProgress(data, goalQuarter(data, now), now).goals.filter((g) => g.stale).length, [data, now])
  const badge = (r: Route) => (r === "today" ? missed : r === "reminders" ? due : r === "goals" ? stale : 0)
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
          <span className="grid size-9 -rotate-6 place-items-center rounded-xl bg-primary text-base font-bold text-primary-foreground shadow-[0_3px_0_0_var(--primary-edge)] transition-transform hover:animate-wiggle">W</span>
          <span>
            Work <span className="marker">tracker</span>
          </span>
        </div>
        {NAV.map(({ route: r, label, icon: Icon }) => (
          <a key={r} href={`#${r}`} className={cn("flex h-11 items-center gap-3 rounded-full px-4 font-medium text-muted-foreground transition-all duration-300 ease-spring hover:translate-x-1 hover:bg-accent/60 hover:text-foreground", route === r && "bg-primary font-semibold text-primary-foreground shadow-[0_3px_0_0_var(--primary-edge)] hover:translate-x-0 hover:bg-primary hover:text-primary-foreground")}>
            <Icon className="size-[18px]" />
            {label}
            {badge(r) > 0 && <span className="ml-auto grid h-5 min-w-5 place-items-center animate-pop rounded-full bg-destructive px-1.5 font-mono text-[11px] font-semibold text-white">{badge(r)}</span>}
          </a>
        ))}
        <button onClick={() => setSettings(true)} className="mt-auto flex h-11 items-center gap-3 rounded-full px-4 font-medium text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground">
          <Settings2 className="size-[18px]" /> Settings
        </button>
      </aside>

      <div className="min-w-0">
        <header className="flex flex-wrap items-center gap-4 px-4 pt-6 pb-4 sm:px-8 sm:pt-8">
          <div className="min-w-0 flex-1">
            <p className="eyebrow mb-1.5">
              {WEEKDAYS[now.getDay()]} · {now.getDate()} {MONTHS[now.getMonth()]} {now.getFullYear()}
            </p>
            <h1 className="text-3xl font-semibold sm:text-4xl">
              <span className="marker">{TITLES[route] || greeting}</span>
            </h1>
          </div>
          <Button variant="ghost" size="icon" className="rounded-full md:hidden" aria-label="Settings" onClick={() => setSettings(true)}>
            <Settings2 />
          </Button>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button size="lg" className="px-5" onClick={() => open()}>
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
          <a key={r} href={`#${r}`} className={cn("relative flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[10.5px] text-muted-foreground transition-colors", route === r && "font-semibold text-foreground")}>
            <span className={cn("grid h-7 w-10 max-w-full place-items-center rounded-full transition-all duration-300 ease-spring", route === r && "-translate-y-0.5 bg-primary text-primary-foreground")}>
              <Icon className="size-5" />
            </span>
            <span className="max-w-full truncate">{short}</span>
            {badge(r) > 0 && <span className="absolute top-1.5 left-[calc(50%+6px)] size-2 rounded-full bg-destructive" />}
          </a>
        ))}
      </nav>
      <SettingsDialog open={settings} onOpenChange={setSettings} />
    </div>
  )
}
