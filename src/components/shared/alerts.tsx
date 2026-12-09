import { BellRing, CalendarX2, Target, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { fmtDateTime, fmtDayLong, today, addDays, ymd } from "@/lib/dates"
import { monthName, monthToRate } from "@/lib/goals"
import { missedDays } from "@/lib/insights"
import { useRoute } from "@/hooks/use-route"
import { markDayOff, updateReminder, useData } from "@/lib/store"
import { useComposer } from "@/components/notes/composer-context"
import { useNow } from "@/hooks/use-now"

/** Due reminders and missed-day prompts, shown at the top of every view. */
export function Alerts() {
  const data = useData()
  const { open } = useComposer()
  const now = useNow()
  const due = Object.values(data.reminders).filter((r) => !r.done && new Date(r.due) <= now)
  const missed = missedDays(data)
  const yesterday = ymd(addDays(new Date(), -1))
  const hasAny = Object.keys(data.notes).length > 0
  const route = useRoute()
  // The Goals view has its own rating card, so the banner shows everywhere else.
  const rate = route === "goals" ? null : monthToRate(data, now)

  return (
    <div className="space-y-3 empty:hidden">
      {due.map((r) => (
        <div key={r.id} className="flex animate-rise flex-wrap items-center gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3">
          <BellRing className="size-5 text-destructive" />
          <div className="min-w-0 flex-1">
            <div className="font-medium">{r.text}</div>
            <div className="text-xs text-destructive">Due {fmtDateTime(r.due)}</div>
          </div>
          <Button size="sm" variant="outline" className="rounded-full" onClick={() => updateReminder(r.id, { done: true })}>
            Mark done
          </Button>
        </div>
      ))}
      {missed.length > 0 && (
        <div className="flex animate-rise flex-wrap items-center gap-3 rounded-2xl border border-primary-edge/40 bg-accent/70 px-4 py-3">
          <CalendarX2 className="size-5 animate-wiggle text-primary-text" />
          <div className="min-w-48 flex-1 font-medium">{missed.includes(yesterday) ? "You haven't added notes for yesterday." : "A few workdays have no notes."} Add them while you remember.</div>
          <div className="flex flex-wrap gap-1.5">
            {missed.slice(0, 5).map((d) => (
              <span key={d} className="inline-flex items-center rounded-full border bg-card text-sm shadow-xs transition-transform duration-300 ease-spring hover:-translate-y-0.5 hover:-rotate-2">
                <button className="h-8 rounded-l-full pr-1 pl-3 hover:text-primary-text" onClick={() => open({ date: d })}>
                  {fmtDayLong(d)}
                </button>
                <button className="grid h-8 w-7 place-items-center rounded-r-full text-muted-foreground hover:text-foreground" title="Day off" aria-label={`Mark ${fmtDayLong(d)} as a day off`} onClick={() => markDayOff(d)}>
                  <X className="size-3.5" />
                </button>
              </span>
            ))}
            {missed.length > 5 && <span className="self-center text-sm text-muted-foreground">+{missed.length - 5} more</span>}
          </div>
        </div>
      )}
      {rate && (
        <div className="flex animate-rise flex-wrap items-center gap-3 rounded-2xl border border-primary-edge/40 bg-accent/70 px-4 py-3">
          <Target className="size-5 text-primary-text" />
          <div className="min-w-48 flex-1 font-medium">Rate your goals for {monthName(rate)}. It takes a minute and shows your trend at quarter end.</div>
          <Button size="sm" className="rounded-full" asChild>
            <a href="#goals">Rate now</a>
          </Button>
        </div>
      )}
      {!hasAny && (
        <div className="flex animate-rise flex-wrap items-center gap-3 rounded-2xl border border-primary-edge/40 bg-accent/70 px-4 py-3">
          <div className="flex-1 font-medium">👋 Welcome. Add today's notes to start. From then on, days you skip will show up here.</div>
          <Button size="sm" className="rounded-full" onClick={() => open({ date: today() })}>
            Add today's notes
          </Button>
        </div>
      )}
    </div>
  )
}
