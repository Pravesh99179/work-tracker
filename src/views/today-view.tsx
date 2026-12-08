import { useMemo } from "react"
import { Flame } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { addDays, fmtDateTime, quarterEnd, quarterLabel, quarterStart, today, WEEKDAYS, ymd } from "@/lib/dates"
import { notesByDay, sortNotes, streak, summarize } from "@/lib/insights"
import { useData } from "@/lib/store"
import { cn } from "@/lib/utils"
import { NoteComposer } from "@/components/notes/note-composer"
import { NoteCard } from "@/components/notes/note-card"
import { useComposer } from "@/components/notes/composer-context"
import { SLATE } from "@/lib/colors"
import { CountUp } from "@/components/shared/count-up"
import { DayScene } from "@/components/shared/day-scene"

export function TodayView() {
  const data = useData()
  const { open } = useComposer()
  const t = today()
  const q = quarterStart(new Date(), data.settings.quarterStartMonth)
  const s = useMemo(() => summarize(data, q), [data, q.getTime()]) // eslint-disable-line react-hooks/exhaustive-deps
  const byDay = useMemo(() => notesByDay(data), [data])
  const todays = sortNotes(byDay.get(t) ?? [])
  const recent = sortNotes(Object.values(data.notes).filter((n) => n.date !== t)).slice(0, 4)
  const qs = q.getTime(),
    qe = quarterEnd(q).getTime(),
    frac = Math.min(1, (Date.now() - qs) / (qe - qs))
  const daysLeft = Math.max(0, Math.ceil((qe - Date.now()) / 864e5))
  const monday = addDays(new Date(), -((new Date().getDay() + 6) % 7))
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  const upcoming = Object.values(data.reminders).filter((r) => !r.done).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 3)

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <Card className="rounded-3xl border shadow-sm lg:row-span-2">
        <CardHeader>
          <CardTitle className="text-2xl leading-tight sm:text-3xl">
            What did you <span className="marker">work on</span> today?
          </CardTitle>
          <p className="text-sm text-muted-foreground">A project title and a few pointers is enough. Saving marks today on your calendar.</p>
        </CardHeader>
        <CardContent>
          <NoteComposer date={t} />
        </CardContent>
      </Card>

      <section className="hero-glow lift relative overflow-hidden rounded-3xl bg-hero p-6 text-hero-foreground shadow-lg">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="inline-flex -rotate-2 rounded-full bg-primary px-3 py-1 font-mono text-[11px] font-medium tracking-wider text-primary-foreground uppercase">{quarterLabel(q, data.settings.quarterStartMonth, true)}</span>
            <div className="mt-5 text-5xl font-semibold tracking-tight">
              <CountUp value={s.activeDays} />
              <span className="ml-2 text-base font-normal tracking-normal text-hero-foreground/70">active days</span>
            </div>
          </div>
          <div className="relative size-24 shrink-0">
            <svg viewBox="0 0 120 120" className="size-full -rotate-90">
              <defs>
                <linearGradient id="ring" x1="0" x2="1">
                  <stop offset="0" style={{ stopColor: "var(--lime)" }} />
                  <stop offset="1" style={{ stopColor: "var(--lime-2)" }} />
                </linearGradient>
              </defs>
              <circle cx="60" cy="60" r="50" fill="none" className="stroke-hero-foreground/15" strokeWidth="10" />
              <circle cx="60" cy="60" r="50" fill="none" stroke="url(#ring)" strokeWidth="10" strokeLinecap="round" strokeDasharray="314.16" strokeDashoffset={314.16 * (1 - frac)} className="transition-[stroke-dashoffset] duration-1000" />
            </svg>
            <div className="absolute inset-0 grid place-content-center text-center font-mono text-[10px] tracking-wide text-hero-foreground/70 uppercase">
              <b className="font-sans text-xl text-hero-foreground">{daysLeft}</b>days left
            </div>
          </div>
        </div>
        <div className="mt-6 grid grid-cols-3 gap-3 font-mono text-[11px] tracking-wide text-hero-foreground/70 uppercase">
          <div>
            <b className="block font-sans text-2xl font-semibold tracking-tight text-hero-foreground normal-case">
              <CountUp value={s.projects.length} />
            </b>
            projects
          </div>
          <div>
            <b className="block font-sans text-2xl font-semibold tracking-tight text-hero-foreground normal-case">
              <CountUp value={s.pocs.length} />
            </b>
            POCs
          </div>
          <div>
            <b className="flex items-center gap-1 font-sans text-2xl font-semibold tracking-tight text-hero-foreground normal-case">
              <CountUp value={streak(data)} />
              <Flame className="size-5 animate-wiggle text-sun" />
            </b>
            day streak
          </div>
        </div>
      </section>

      <Card className="min-w-0 rounded-3xl shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="eyebrow">This week</CardTitle>
          <a href="#calendar" className="text-sm font-medium text-primary-text underline-offset-4 hover:underline">
            Calendar →
          </a>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-7 gap-1.5">
            {week.map((d) => {
              const k = ymd(d)
              const ns = byDay.get(k) ?? []
              const pids = [...new Set(ns.map((n) => n.projectId))]
              return (
                <button key={k} disabled={k > t} onClick={() => open({ date: k })} className={cn("flex flex-col items-center gap-1.5 rounded-2xl py-2 transition-all duration-300 ease-spring hover:-translate-y-1 hover:bg-accent disabled:opacity-40 disabled:hover:translate-y-0", k === t && "bg-primary text-primary-foreground shadow-[0_3px_0_0_var(--primary-edge)] hover:bg-primary")}>
                  <span className={cn("font-mono text-[10px] uppercase", k === t ? "text-primary-foreground/70" : "text-muted-foreground")}>{WEEKDAYS[d.getDay()]}</span>
                  <span className="text-sm font-semibold">{d.getDate()}</span>
                  <span className="flex h-2 gap-0.5">
                    {pids.slice(0, 3).map((p) => (
                      <span key={p} className="size-2 rounded-full" style={{ background: data.projects[p]?.color ?? SLATE }} />
                    ))}
                  </span>
                </button>
              )
            })}
          </div>
          {upcoming.length > 0 && (
            <div className="mt-5 space-y-2 border-t pt-4">
              <div className="eyebrow">Coming up</div>
              {upcoming.map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-3 text-sm">
                  <span className="truncate">{r.text}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{fmtDateTime(r.due)}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <section className="lg:col-span-2">
        <h2 className="mb-3 text-xl font-semibold">{todays.length ? "Today's notes" : "Recent notes"}</h2>
        {(todays.length ? todays : recent).length ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {(todays.length ? todays : recent).map((n) => (
              <NoteCard key={n.id} note={n} showDate={!todays.length} />
            ))}
          </div>
        ) : (
          <p className="paper rounded-3xl border-2 border-dashed p-8 text-center text-muted-foreground">Your notes will show up here once you save one.</p>
        )}
      </section>

      <DayScene className="-mx-4 overflow-hidden sm:-mx-8 lg:col-span-2" />
    </div>
  )
}
