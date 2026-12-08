import { useState } from "react"
import { CalendarDays, Clock, Plus, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { fmtDayLong, fmtMinutes, parseDay, today, ymd } from "@/lib/dates"
import { ensureProject, getState, saveNote } from "@/lib/store"
import type { Note } from "@/lib/types"
import { cn } from "@/lib/utils"
import { PointsEditor } from "./points-editor"
import { PocInput } from "./poc-input"
import { ProjectPicker } from "./project-picker"

const TIME_PRESETS = [15, 30, 60, 120, 240, 480]

/**
 * The primary action of the app: project title + pointers (+ optional POCs and time).
 * Saving marks the day on the calendar automatically.
 */
export function NoteComposer({ note, date, projectName, onSaved, autoFocus, className }: { note?: Note; date?: string; projectName?: string; onSaved?: () => void; autoFocus?: boolean; className?: string }) {
  const [project, setProject] = useState(note ? (getState().projects[note.projectId]?.name ?? "") : (projectName ?? ""))
  const [day, setDay] = useState(note?.date ?? date ?? today())
  const [points, setPoints] = useState<string[]>(note?.points.length ? note.points : [""])
  const [pocs, setPocs] = useState<string[]>(note?.pocs ?? [])
  const [minutes, setMinutes] = useState<number | undefined>(note?.minutes)
  const [showTime, setShowTime] = useState(!!note?.minutes)
  const [calOpen, setCalOpen] = useState(false)

  const clean = points.map((p) => p.trim()).filter(Boolean)
  const canSave = project.trim() && clean.length > 0

  const submit = () => {
    if (!canSave) {
      toast.error(project.trim() ? "Add at least one point" : "Add a project title")
      return
    }
    const projectId = ensureProject(project)
    saveNote({ projectId, date: day, points: clean, pocs, minutes: showTime ? minutes : undefined }, note?.id)
    toast.success(note ? "Note updated" : `Added to ${fmtDayLong(day).toLowerCase() === "today" ? "today" : fmtDayLong(day)}`, { description: `${project.trim()} · ${clean.length} point${clean.length > 1 ? "s" : ""}` })
    if (!note) {
      setPoints([""])
      setPocs([])
      setMinutes(undefined)
      setShowTime(false)
    }
    onSaved?.()
  }

  return (
    <form
      className={cn("space-y-5", className)}
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <ProjectPicker value={project} onChange={setProject} autoFocus={autoFocus} />

      <div className="rounded-xl border bg-surface/60 py-1.5">
        <PointsEditor value={points} onChange={setPoints} onSubmit={submit} />
      </div>
      <p className="-mt-3 px-1 text-xs text-muted-foreground">Enter adds the next point. Pasting a list makes one point per line.</p>

      <div>
        <div className="mb-1.5 text-sm font-medium text-muted-foreground">POCs</div>
        <PocInput value={pocs} onChange={setPocs} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Popover open={calOpen} onOpenChange={setCalOpen}>
          <PopoverTrigger asChild>
            <Button type="button" variant="outline" className="rounded-full">
              <CalendarDays /> {fmtDayLong(day)}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              selected={parseDay(day)}
              disabled={{ after: new Date() }}
              onSelect={(d) => {
                if (d) setDay(ymd(d))
                setCalOpen(false)
              }}
            />
          </PopoverContent>
        </Popover>
        {!showTime ? (
          <Button type="button" variant="ghost" className="rounded-full text-muted-foreground" onClick={() => setShowTime(true)}>
            <Clock /> Add time (optional)
          </Button>
        ) : (
          <div className="flex animate-in flex-wrap items-center gap-1.5 fade-in slide-in-from-left-2">
            {TIME_PRESETS.map((m) => (
              <button key={m} type="button" onClick={() => setMinutes(m)} className={cn("h-8 rounded-full border px-3 text-sm transition-colors hover:bg-accent", minutes === m && "border-primary bg-primary text-primary-foreground hover:bg-primary")}>
                {fmtMinutes(m)}
              </button>
            ))}
            <button type="button" aria-label="Remove time" className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-accent" onClick={() => { setShowTime(false); setMinutes(undefined) }}>
              <X className="size-4" />
            </button>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 border-t pt-4">
        <span className="hidden text-xs text-muted-foreground sm:block">Ctrl/⌘ + Enter to save</span>
        <Button type="submit" size="lg" className="ml-auto rounded-full px-6 shadow-lg shadow-primary/25 transition-transform active:scale-[.97]" disabled={!canSave}>
          <Plus /> {note ? "Update note" : "Save note"}
        </Button>
      </div>
    </form>
  )
}
