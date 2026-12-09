import { useMemo, useState } from "react"
import { CalendarClock, ChevronLeft, ChevronRight, Copy, Pencil, Plus, RotateCcw, Target, X } from "lucide-react"
import { toast } from "sonner"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Progress } from "@/components/ui/progress"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { CountUp } from "@/components/shared/count-up"
import { ProjectDot } from "@/components/shared/poc-avatars"
import { GoalEditor } from "@/components/goals/goal-editor"
import { useComposer } from "@/components/notes/composer-context"
import { SLATE } from "@/lib/colors"
import { fmtDay, monthsBetween, quarterLabel, quarterStart, shiftQuarter, today, ymd } from "@/lib/dates"
import { goalProgress, goalQuarter, goalReportText, monthKey, monthName, monthToRate, PACE_LABEL, quarterMonths, RATINGS, seedGoals, type GoalProgress, type Pace } from "@/lib/goals"
import { rateGoal, restoreStartingGoals, setPointGoal, updateSettings, useData } from "@/lib/store"
import type { Goal } from "@/lib/types"
import { cn } from "@/lib/utils"

const PACE_CLASS: Record<Pace, string> = {
  done: "bg-primary text-primary-foreground",
  on: "bg-secondary text-foreground",
  behind: "border border-destructive/40 bg-destructive/5 text-destructive",
  upcoming: "bg-muted text-muted-foreground",
}

function Rating({ goal, month, disabled }: { goal: Goal; month: string; disabled?: boolean }) {
  return (
    <ToggleGroup
      type="single"
      variant="outline"
      size="sm"
      disabled={disabled}
      value={goal.ratings[month] ? String(goal.ratings[month]) : ""}
      onValueChange={(v) => rateGoal(goal.id, month, v ? Number(v) : null)}
      className="rounded-full bg-card"
      aria-label={`${goal.title}, ${monthName(month)} self-rating`}
    >
      {RATINGS.map((label, i) => (
        <ToggleGroupItem key={label} value={String(i + 1)} title={label} aria-label={label} className="min-w-9 first:rounded-l-full last:rounded-r-full data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">
          {i + 1}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

/** Goals for a quarter: targets, evidence linked from notes, monthly self-ratings, and a report to copy. */
export function GoalsView() {
  const data = useData()
  const { open } = useComposer()
  const sm = data.settings.quarterStartMonth
  const current = quarterStart(new Date(), sm)
  const [offset, setOffset] = useState(() => monthsBetween(current, goalQuarter(data)) / 3)
  const q = shiftQuarter(current, offset)
  const r = useMemo(() => goalProgress(data, q), [data, q.getTime()]) // eslint-disable-line react-hooks/exhaustive-deps
  const [editing, setEditing] = useState<Goal | "new" | null>(null)
  const rateMonth = monthToRate(data)
  const missingSeeds = Object.keys(seedGoals()).filter((id) => !data.goals[id]).length
  const name = (id: string) => data.projects[id]?.name ?? "Untitled project"
  const thisMonth = monthKey(new Date())
  const isGoalQuarter = q.getTime() === goalQuarter(data).getTime()

  const step = (n: number) => {
    const next = offset + n
    setOffset(next)
    // The current or next quarter becomes the goal quarter (alerts and badges follow it); older ones are view-only.
    if (next >= 0) updateSettings({ goalQuarter: ymd(shiftQuarter(current, next)) })
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(goalReportText(data, q, r))
      toast.success("Goal report copied", { description: "Each goal with its targets, self-ratings and evidence." })
    } catch {
      toast.error("Your browser blocked copying")
    }
  }

  const attention = r.goals.filter((g) => g.stale || g.pace === "behind")
  const maxWeek = Math.max(1, r.early, ...r.weeks.map((w) => w.count))

  const goalItem = (g: GoalProgress) => (
    <AccordionItem key={g.goal.id} value={g.goal.id}>
      <AccordionTrigger className="items-center gap-3 hover:no-underline">
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate font-medium">{g.goal.title}</span>
            {g.stale && (
              <span title="No evidence for 3+ weeks" className="inline-flex shrink-0 items-center gap-1 text-xs text-destructive">
                <CalendarClock className="size-3.5" />
                <span className="max-sm:hidden">Quiet 3+ weeks</span>
              </span>
            )}
          </span>
          <Progress value={g.pct * 100} className="mt-2 h-1.5" />
        </span>
        <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium max-sm:hidden", PACE_CLASS[g.pace])}>{PACE_LABEL[g.pace]}</span>
        <span className="w-11 shrink-0 text-right text-sm font-semibold tabular-nums">{Math.round(g.pct * 100)}%</span>
      </AccordionTrigger>
      <AccordionContent className="space-y-5">
        {g.goal.description && <p className="text-sm text-muted-foreground">{g.goal.description}</p>}
        {g.signals.map((s) => (
          <div key={s.signal.id} className="space-y-2">
            <div className="flex items-baseline gap-2">
              <span className="min-w-0 flex-1 font-medium">{s.signal.name}</span>
              {s.signal.tag && <span className="font-mono text-[11px] text-muted-foreground">#{s.signal.tag}</span>}
              <span className="text-sm font-semibold tabular-nums">
                {s.count}/{s.signal.target}
              </span>
            </div>
            <Progress value={s.signal.target ? Math.min(100, (s.count / s.signal.target) * 100) : 0} className="h-1.5" />
            {s.evidence.length ? (
              <ol className="space-y-1 border-l pl-3">
                {[...s.evidence].reverse().map((e) => (
                  <li key={`${e.note.id}:${e.point}`} className="group flex items-start gap-2 text-sm">
                    <span className="mt-0.5 w-12 shrink-0 font-mono text-[11px] text-muted-foreground uppercase">{fmtDay(e.note.date)}</span>
                    <button type="button" onClick={() => open({ note: e.note })} className="min-w-0 flex-1 text-left hover:underline" title="Open the note">
                      <ProjectDot color={data.projects[e.note.projectId]?.color ?? SLATE} className="mr-1.5 inline-block align-middle" />
                      <span className="text-muted-foreground">{name(e.note.projectId)}:</span> {e.point}
                      {e.early && <span className="ml-1.5 text-xs text-muted-foreground">(before quarter)</span>}
                    </button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Doesn't count toward this"
                      title="Doesn't count toward this"
                      className="size-7 md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100"
                      onClick={() => setPointGoal(e.note.id, e.point, s.signal.id, false)}
                    >
                      <X />
                    </Button>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-xs text-muted-foreground">
                No evidence yet. Write {s.signal.tag ? <span className="font-mono">#{s.signal.tag}</span> : "a point"} in a note
                {s.signal.keywords[0] ? <>, or mention “{s.signal.keywords[0].replace(/\*/g, "").replace(/\s*&\s*/g, " … ")}”</> : null}.
              </p>
            )}
          </div>
        ))}
        <div className="space-y-2 rounded-2xl bg-surface p-3">
          <div className="eyebrow">Self-rating · 1 {RATINGS[0]} · 2 {RATINGS[1]} · 3 {RATINGS[2]} · 4 {RATINGS[3]}</div>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {quarterMonths(q).map((m) => (
              <div key={m} className="flex items-center gap-2">
                <span className="w-16 text-sm">{monthName(m)}</span>
                <Rating goal={g.goal} month={m} disabled={m > thisMonth} />
              </div>
            ))}
          </div>
        </div>
        <Button variant="outline" size="sm" className="rounded-full" onClick={() => setEditing(g.goal)}>
          <Pencil /> Edit goal and signals
        </Button>
      </AccordionContent>
    </AccordionItem>
  )

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 rounded-full border bg-card p-1 shadow-xs">
          <Button variant="ghost" size="icon-sm" className="rounded-full" aria-label="Previous quarter" onClick={() => step(-1)}>
            <ChevronLeft />
          </Button>
          <span className="min-w-32 text-center font-semibold">{quarterLabel(q, sm)}</span>
          <Button variant="ghost" size="icon-sm" className="rounded-full" aria-label="Next quarter" onClick={() => step(1)} disabled={offset >= 1}>
            <ChevronRight />
          </Button>
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <Checkbox checked={data.settings.goalBackfill} onCheckedChange={(c) => updateSettings({ goalBackfill: !!c })} />
          Count notes from before the quarter
        </label>
        <div className="ml-auto flex gap-2">
          <Button variant="outline" className="rounded-full" onClick={() => setEditing("new")}>
            <Plus /> <span className="max-sm:hidden">New goal</span>
          </Button>
          <Button className="rounded-full" onClick={copy} disabled={!r.goals.length}>
            <Copy /> Copy report
          </Button>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">
        {quarterLabel(q, sm, true)}
        {isGoalQuarter ? " · your goal quarter" : offset < 0 ? " · past quarter, view only" : ""}
      </p>

      <Card className="hero-glow lift relative overflow-hidden rounded-3xl border-0 bg-hero text-hero-foreground shadow-sm">
        <CardContent className="grid gap-6 px-6 py-2 md:grid-cols-[auto_minmax(0,1fr)] md:items-end">
          <div>
            <div className="eyebrow text-hero-foreground/70">Of targets reached</div>
            <div className="text-5xl font-semibold tracking-tight">
              <CountUp value={Math.round(r.pct * 100)} />%
            </div>
            <div className="mt-2 space-y-0.5 text-sm text-hero-foreground/80">
              <div>
                {r.signalsMet} of {r.signalCount} signals met
              </div>
              <div>
                {r.total} pieces of evidence{r.early ? ` · ${r.early} from before ${quarterLabel(q, sm)}` : ""}
              </div>
              <div>{r.elapsed === 0 ? `Starts ${fmtDay(ymd(q))}` : r.elapsed >= 1 ? "Quarter ended" : `${Math.round(r.elapsed * 100)}% of the quarter gone`}</div>
            </div>
          </div>
          <div>
            <div className="eyebrow mb-2 text-hero-foreground/70">Evidence per week</div>
            <div className="flex h-24 items-end gap-1" role="img" aria-label={`Evidence per week: ${r.weeks.map((w) => w.count).join(", ")}`}>
              {r.early > 0 && (
                <span title={`Before the quarter: ${r.early}`} className="flex h-full flex-[1.4] flex-col justify-end">
                  <span className="rounded-t-md bg-hero-foreground/15 transition-all duration-700" style={{ height: `${(r.early / maxWeek) * 100}%` }} />
                </span>
              )}
              {r.weeks.map((w, i) => (
                <span key={w.start} title={`Week ${i + 1} (from ${fmtDay(w.start)}): ${w.count}`} className="flex h-full flex-1 flex-col justify-end">
                  <span
                    className={cn("min-h-1 rounded-t-md transition-all duration-700", i === r.currentWeek ? "bg-primary" : "bg-hero-foreground/35")}
                    style={{ height: `${(w.count / maxWeek) * 100}%` }}
                  />
                </span>
              ))}
            </div>
            <div className="mt-1 flex justify-between font-mono text-[10px] text-hero-foreground/60 uppercase">
              <span>{r.early > 0 ? "Before" : fmtDay(r.weeks[0]?.start ?? today())}</span>
              <span>{fmtDay(r.weeks.at(-1)?.start ?? today())}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {rateMonth && isGoalQuarter && (
        <Card className="animate-rise rounded-3xl border-primary-edge/40 bg-accent/70 shadow-sm">
          <CardHeader>
            <CardTitle>How did {monthName(rateMonth)} go?</CardTitle>
            <p className="text-sm text-muted-foreground">
              Rate each goal against what good looks like, with your evidence below in mind. 1 {RATINGS[0]} · 2 {RATINGS[1]} · 3 {RATINGS[2]} · 4 {RATINGS[3]}.
            </p>
          </CardHeader>
          <CardContent className="space-y-2">
            {r.goals.map((g) => (
              <div key={g.goal.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <span className="min-w-0 flex-1 basis-48 text-sm font-medium">{g.goal.title}</span>
                <Rating goal={g.goal} month={rateMonth} />
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {attention.length > 0 && r.inQuarter && (
        <div className="flex animate-rise flex-wrap items-center gap-2 rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm">
          <CalendarClock className="size-5 text-destructive" />
          <span className="font-medium">Needs attention:</span>
          {attention.map((g) => (
            <span key={g.goal.id} className="rounded-full border bg-card px-2.5 py-0.5">
              {g.goal.title.split(/[,&]/)[0].trim()} · {g.stale ? "quiet 3+ weeks" : "behind pace"}
            </span>
          ))}
        </div>
      )}

      <Card className="min-w-0 rounded-3xl shadow-sm">
        <CardHeader>
          <CardTitle>Goals</CardTitle>
          <p className="text-sm text-muted-foreground">
            Points from your notes count automatically from keywords and #tags. Open a goal to see the evidence, remove a wrong match or rate a month. Open action items count once they're done.
          </p>
        </CardHeader>
        <CardContent>
          {r.goals.length ? (
            <Accordion type="multiple">{r.goals.map(goalItem)}</Accordion>
          ) : (
            <div className="flex flex-col items-center gap-2 py-10 text-center">
              <span className="grid size-12 animate-pop place-items-center rounded-2xl bg-primary text-primary-foreground">
                <Target />
              </span>
              <p className="font-semibold">No goals yet</p>
              <p className="max-w-sm text-sm text-muted-foreground">Add a goal with a few measurable signals, or bring back the starting framework.</p>
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="outline" size="sm" className="rounded-full" onClick={() => setEditing("new")}>
              <Plus /> New goal
            </Button>
            {missingSeeds > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="rounded-full"
                onClick={() => {
                  const n = restoreStartingGoals()
                  toast.success(`${n} starting goal${n === 1 ? "" : "s"} restored`)
                }}
              >
                <RotateCcw /> Restore starting goals ({missingSeeds})
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <GoalEditor goal={editing && editing !== "new" ? editing : undefined} open={editing !== null} onOpenChange={(o) => !o && setEditing(null)} />
    </div>
  )
}
