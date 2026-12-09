import { useEffect, useMemo, useState } from "react"
import { CalendarDays, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { PointsEditor } from "@/components/notes/points-editor"
import { fmtDayLong, parseDay, today, ymd } from "@/lib/dates"
import { guessTone, knownFeatures, knownPersonas } from "@/lib/research"
import { deleteCall, ensurePerson, getState, restoreCall, saveCall, useData } from "@/lib/store"
import type { Call, Tone } from "@/lib/types"
import { PickInput, TagInput, TONE_BAR } from "./feedback-bits"

export interface CallTarget {
  call?: Call
  personId?: string
}

/** Log or edit a user call: who, when, which features, and what they said. */
export function CallEditor({ target, onOpenChange }: { target: CallTarget | null; onOpenChange: (o: boolean) => void }) {
  const data = useData()
  const open = target !== null
  const [person, setPerson] = useState("")
  const [persona, setPersona] = useState("")
  const [day, setDay] = useState(today())
  const [title, setTitle] = useState("")
  const [features, setFeatures] = useState<string[]>([])
  const [points, setPoints] = useState<string[]>([""])
  const [link, setLink] = useState("")
  const [calOpen, setCalOpen] = useState(false)

  useEffect(() => {
    if (!target) return
    const c = target.call
    const s = getState()
    setPerson(s.people[c?.personId ?? target.personId ?? ""]?.name ?? "")
    setPersona("")
    setDay(c?.date ?? today())
    setTitle(c?.title ?? "")
    setFeatures(c?.features ?? [])
    setPoints(c?.points.length ? c.points : [""])
    setLink(c?.link ?? "")
  }, [target])

  const people = useMemo(() => {
    const last = new Map<string, string>()
    for (const c of Object.values(data.calls)) if ((last.get(c.personId) ?? "") < c.date) last.set(c.personId, c.date)
    return Object.values(data.people)
      .sort((a, b) => (last.get(b.id) ?? "").localeCompare(last.get(a.id) ?? "") || b.createdAt - a.createdAt)
      .map((p) => p.name)
  }, [data.people, data.calls])
  const isNew = person.trim() && !people.some((n) => n.toLowerCase() === person.trim().toLowerCase())
  const clean = points.map((p) => p.trim()).filter(Boolean)
  const valid = person.trim() && clean.length > 0
  const tones = clean.map(guessTone).reduce((m, t) => ({ ...m, [t]: (m[t] ?? 0) + 1 }), {} as Partial<Record<Tone, number>>)

  const save = () => {
    if (!valid) {
      toast.error(person.trim() ? "Add at least one point" : "Who was the call with?")
      return
    }
    const personId = ensurePerson(person, persona)
    saveCall({ personId, date: day, title: title.trim(), features, points: clean, link: link.trim() || undefined }, target?.call?.id)
    toast.success(target?.call ? "Call updated" : "Call logged", { description: `${person.trim()} · ${clean.length} point${clean.length > 1 ? "s" : ""}` })
    onOpenChange(false)
  }

  const remove = () => {
    if (!target?.call) return
    const removed = deleteCall(target.call.id)
    onOpenChange(false)
    if (removed) toast("Call deleted", { action: { label: "Undo", onClick: () => restoreCall(removed) } })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto rounded-3xl p-5 sm:max-w-xl sm:p-7">
        <DialogHeader>
          <DialogTitle className="text-xl">{target?.call ? "Edit call" : "Log a user call"}</DialogTitle>
          <DialogDescription>Who you talked to and what they said. Each point is sorted into pain points, asks, love and notes, and filed under its features.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="call-person">Person</Label>
            <PickInput id="call-person" value={person} onChange={setPerson} options={people} placeholder="Name, e.g. Asha Rao" badge="New person" className="h-12 text-lg font-medium" />
          </div>
          {isNew && (
            <div className="animate-rise space-y-2">
              <Label htmlFor="call-persona">Persona (optional)</Label>
              <PickInput id="call-persona" value={persona} onChange={setPersona} options={knownPersonas(data)} placeholder="e.g. Wedding photographer, Studio owner" />
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <Popover open={calOpen} onOpenChange={setCalOpen}>
              <PopoverTrigger asChild>
                <Button type="button" variant="outline" className="rounded-full">
                  <CalendarDays /> {fmtDayLong(day)}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start" title="Day of the call">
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
            <Input aria-label="Call title (optional)" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title (optional), e.g. Onboarding interview" className="h-9 min-w-48 flex-1 rounded-full" />
          </div>

          <div className="space-y-2">
            <Label>Features discussed</Label>
            <TagInput value={features} onChange={setFeatures} suggestions={knownFeatures(data)} placeholder="e.g. Smart culling, Export" />
          </div>

          <div className="space-y-2">
            <Label>What they said</Label>
            <div className="paper rounded-2xl border bg-surface py-1.5">
              <PointsEditor value={points} onChange={setPoints} onSubmit={save} placeholder="What did they say?" />
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-xs text-muted-foreground">
              <span>
                Start a point with <span className="font-mono">-</span> for a pain point, <span className="font-mono">?</span> for an ask, <span className="font-mono">+</span> for love, or let the app guess. Add <span className="font-mono">#feature</span> to file a point under another feature.
              </span>
              {clean.length > 0 && (
                <span className="inline-flex items-center gap-2">
                  {(Object.keys(tones) as Tone[]).map((t) => (
                    <span key={t} className="inline-flex items-center gap-1">
                      <span className={`size-2 rounded-full ${TONE_BAR[t]}`} />
                      {tones[t]} {t}
                    </span>
                  ))}
                </span>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="call-link">Recording or notes link (optional)</Label>
            <Input id="call-link" type="url" inputMode="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" className="h-11 rounded-xl" />
          </div>

          <DialogFooter className="gap-2 border-t pt-4 sm:justify-between">
            {target?.call ? (
              <Button type="button" variant="ghost" className="rounded-full text-destructive hover:text-destructive" onClick={remove}>
                <Trash2 /> Delete call
              </Button>
            ) : (
              <span className="hidden font-mono text-[11px] text-muted-foreground sm:block sm:self-center">Ctrl/⌘ + Enter to save</span>
            )}
            <Button type="submit" size="lg" className="px-6" disabled={!valid}>
              <Plus /> {target?.call ? "Update call" : "Save call"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
