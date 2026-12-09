import { useEffect, useMemo, useState } from "react"
import { CalendarDays, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Textarea } from "@/components/ui/textarea"
import { fmtDayLong, parseDay, today, ymd } from "@/lib/dates"
import { callLinks, featureKey, featureNames, guessTone, knownFeatures, knownPersonas, pointFeatures, pointText, splitNotes, TONE_PLURAL, TONES } from "@/lib/research"
import { deleteCall, ensurePerson, getState, restoreCall, saveCall, useData } from "@/lib/store"
import type { Call, Link } from "@/lib/types"
import { cleanLinks } from "@/lib/links"
import { LinksInput } from "@/components/shared/links"
import { FeatureChip, PickInput, TagInput, ToneBadge } from "./feedback-bits"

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
  const [notes, setNotes] = useState("")
  const [links, setLinks] = useState<Link[]>([])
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
    setNotes(c?.notes ?? c?.points.join("\n") ?? "")
    setLinks(c ? callLinks(c) : [])
  }, [target])

  const people = useMemo(() => {
    const last = new Map<string, string>()
    for (const c of Object.values(data.calls)) if ((last.get(c.personId) ?? "") < c.date) last.set(c.personId, c.date)
    return Object.values(data.people)
      .sort((a, b) => (last.get(b.id) ?? "").localeCompare(last.get(a.id) ?? "") || b.createdAt - a.createdAt)
      .map((p) => p.name)
  }, [data.people, data.calls])
  const isNew = person.trim() && !people.some((n) => n.toLowerCase() === person.trim().toLowerCase())
  const clean = useMemo(() => splitNotes(notes), [notes])
  const valid = person.trim() && clean.length > 0
  // Preview of how the notes will be laid out: the same rules the page uses after saving.
  const names = useMemo(() => {
    const m = featureNames(data)
    for (const f of features) if (!m.has(featureKey(f))) m.set(featureKey(f), f)
    return m
  }, [data, features])
  const preview = clean.map((p) => ({ p, tone: guessTone(p), features: pointFeatures({ features }, p, names) }))

  const save = () => {
    if (!valid) {
      toast.error(person.trim() ? "Add your notes from the call" : "Who was the call with?")
      return
    }
    const personId = ensurePerson(person, persona)
    saveCall({ personId, date: day, title: title.trim(), features, points: clean, notes: notes.trim(), links: cleanLinks(links) }, target?.call?.id)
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
          <DialogDescription>Who you talked to and your notes in your own words. They are laid out into pain points, asks, love and notes, filed under features.</DialogDescription>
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
            <Label htmlFor="call-notes">Notes</Label>
            <Textarea
              id="call-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault()
                  save()
                }
              }}
              rows={6}
              placeholder={"Write it the way it was said. e.g.\nShe shoots 40 weddings a year. Culling takes her a whole evening. Loves the export to Lightroom but the settings dialog is confusing. Would love face grouping."}
              className="paper max-h-[50dvh] min-h-40 rounded-2xl bg-surface px-4 py-2.5 text-base leading-[40px] [field-sizing:content]"
            />
            <p className="px-1 text-xs text-muted-foreground">
              Each sentence becomes a point. Quotes stay whole and “X but Y” is split in two. A feature you name (“the export”) files it there. Start a line with <span className="font-mono">-</span> pain, <span className="font-mono">?</span> ask or <span className="font-mono">+</span> love to decide yourself, and end it with <span className="font-mono">#feature</span> to file the whole line.
            </p>
          </div>

          {preview.length > 0 && (
            <div className="animate-rise space-y-3 rounded-2xl border bg-card p-3.5">
              <div className="eyebrow">
                Laid out as {preview.length} point{preview.length === 1 ? "" : "s"}
              </div>
              {TONES.filter((t) => preview.some((x) => x.tone === t)).map((t) => (
                <div key={t} className="space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-medium">
                    <ToneBadge tone={t} label={false} className="h-5 px-1.5" />
                    {TONE_PLURAL[t]}
                  </div>
                  <ul className="space-y-1.5 pl-7">
                    {preview
                      .filter((x) => x.tone === t)
                      .map((x, i) => (
                        <li key={i} className="text-sm [overflow-wrap:anywhere]">
                          {pointText(x.p)}
                          {x.features.map((f) => f.key).join() !== features.map(featureKey).join() &&
                            x.features.map((f) => <FeatureChip key={f.key} name={f.name} className="ml-1.5 align-middle" />)}
                        </li>
                      ))}
                  </ul>
                </div>
              ))}
              <p className="text-xs text-muted-foreground">
                {features.length ? `Points without a chip go under ${features.join(", ")}. ` : "Add features above, or name one in a sentence, to file points. "}
                Wrong type? Tap it on the page after saving to change it.
              </p>
            </div>
          )}

          <div className="space-y-2">
            <Label>Links (optional)</Label>
            <LinksInput value={links} onChange={setLinks} />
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
