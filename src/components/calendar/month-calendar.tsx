import { useMemo, useState } from "react"
import { SLATE } from "@/lib/colors"
import { ChevronLeft, ChevronRight, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { addDays, fmtDayLong, fmtMinutes, MONTHS, today, ymd } from "@/lib/dates"
import { missedDays, notesByDay, sortNotes } from "@/lib/insights"
import { useData } from "@/lib/store"
import { cn } from "@/lib/utils"
import { NoteCard } from "@/components/notes/note-card"
import { useComposer } from "@/components/notes/composer-context"
import { ProjectDot } from "@/components/shared/poc-avatars"
import { useIsMobile } from "@/hooks/use-mobile"

const WD = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

/**
 * Month grid that marks itself from your notes: each day shows the projects you wrote notes for.
 * Tap a day to see its notes in a side panel (bottom sheet on phones).
 */
export function MonthCalendar() {
  const data = useData()
  const { open } = useComposer()
  const mobile = useIsMobile()
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  const [selected, setSelected] = useState<string | null>(null)
  const byDay = useMemo(() => notesByDay(data), [data])
  const missed = useMemo(() => new Set(missedDays(data, 60)), [data])
  const t = today()

  const start = addDays(month, -((month.getDay() + 6) % 7))
  const weeks = Math.ceil(((month.getDay() + 6) % 7 + new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()) / 7)
  const cells = Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i))
  const monthNotes = [...byDay.entries()].filter(([d]) => d.startsWith(ymd(month).slice(0, 7)))
  const monthProjects = new Set(monthNotes.flatMap(([, ns]) => ns.map((n) => n.projectId)))

  const dayNotes = selected ? sortNotes(byDay.get(selected) ?? []) : []

  return (
    <div className="rounded-3xl border bg-card p-3 shadow-sm sm:p-5">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h2 className="text-xl font-semibold">
          {MONTHS[month.getMonth()]} {month.getFullYear()}
        </h2>
        <span className="text-sm text-muted-foreground">
          {monthNotes.length} {monthNotes.length === 1 ? "day" : "days"} marked · {monthProjects.size} {monthProjects.size === 1 ? "project" : "projects"}
        </span>
        <div className="ml-auto flex items-center gap-1">
          <Button variant="outline" size="icon" className="rounded-full" aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>
            <ChevronLeft />
          </Button>
          <Button variant="outline" className="rounded-full" onClick={() => setMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}>
            Today
          </Button>
          <Button variant="outline" size="icon" className="rounded-full" aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>
            <ChevronRight />
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-muted-foreground sm:gap-2">
        {WD.map((d) => (
          <div key={d} className="pb-1">
            {mobile ? d[0] : d}
          </div>
        ))}
      </div>
      <div key={ymd(month)} className="grid animate-rise grid-cols-7 gap-1 sm:gap-2">
        {cells.map((d) => {
          const k = ymd(d)
          const ns = byDay.get(k) ?? []
          const pids = [...new Set(ns.map((n) => n.projectId))]
          const out = d.getMonth() !== month.getMonth()
          const future = k > t
          const isMissed = missed.has(k)
          const mins = ns.reduce((a, n) => a + (n.minutes ?? 0), 0)
          return (
            <button
              key={k}
              disabled={future && !ns.length}
              onClick={() => setSelected(k)}
              className={cn(
                "group relative flex min-h-16 flex-col items-stretch gap-1 rounded-xl border border-transparent p-1.5 text-left transition-all sm:min-h-24 sm:p-2",
                "duration-300 ease-spring hover:-translate-y-1 hover:-rotate-1 hover:border-border hover:bg-accent/40 hover:shadow-sm disabled:pointer-events-none",
                out && "opacity-40",
                future && "opacity-40",
                ns.length > 0 && "bg-surface",
                isMissed && "border-dashed border-destructive/50",
                k === t && "ring-2 ring-primary-edge",
              )}
              aria-label={`${fmtDayLong(k)}: ${pids.length ? pids.map((p) => data.projects[p]?.name).join(", ") : isMissed ? "no notes" : "nothing"}`}
            >
              <span className={cn("text-xs font-medium sm:text-sm", k === t && "grid size-6 place-items-center rounded-full bg-primary text-primary-foreground")}>{d.getDate()}</span>
              {mobile ? (
                <span className="flex flex-wrap gap-0.5">
                  {pids.slice(0, 4).map((p) => (
                    <span key={p} className="size-2 rounded-full" style={{ background: data.projects[p]?.color }} />
                  ))}
                </span>
              ) : (
                <span className="flex flex-col gap-0.5">
                  {pids.slice(0, 3).map((p) => (
                    <span key={p} className="truncate rounded-md px-1.5 py-0.5 text-[11px] leading-tight font-medium text-white" style={{ background: data.projects[p]?.color }}>
                      {data.projects[p]?.name}
                    </span>
                  ))}
                  {pids.length > 3 && <span className="text-[11px] text-muted-foreground">+{pids.length - 3} more</span>}
                </span>
              )}
              {!mobile && mins > 0 && <span className="mt-auto text-[11px] text-muted-foreground">{fmtMinutes(mins)}</span>}
              {isMissed && !mobile && <span className="mt-auto text-[11px] text-destructive opacity-0 transition-opacity group-hover:opacity-100">Add notes</span>}
            </button>
          )
        })}
      </div>
      {monthProjects.size > 0 && (
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
          {[...monthProjects].map((p) => (
            <span key={p} className="inline-flex items-center gap-1.5">
              <ProjectDot color={data.projects[p]?.color ?? SLATE} />
              {data.projects[p]?.name}
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-[3px] border border-dashed border-destructive" /> Workday without notes
          </span>
        </div>
      )}

      <Sheet open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <SheetContent side={mobile ? "bottom" : "right"} className={cn("gap-0 overflow-y-auto", mobile ? "max-h-[85dvh] rounded-t-3xl" : "w-full sm:max-w-md")}>
          {selected && (
            <>
              <SheetHeader className="pb-2">
                <SheetTitle className="text-xl">{fmtDayLong(selected)}</SheetTitle>
                <SheetDescription>{dayNotes.length ? `${dayNotes.length} note${dayNotes.length > 1 ? "s" : ""}` : "No notes for this day yet."}</SheetDescription>
              </SheetHeader>
              <div className="space-y-3 px-4 pb-6">
                {dayNotes.map((n) => (
                  <NoteCard key={n.id} note={n} />
                ))}
                <Button className="w-full rounded-full" size="lg" onClick={() => open({ date: selected })}>
                  <Plus /> Add notes for this day
                </Button>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}
