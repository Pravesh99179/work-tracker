import { useEffect, useMemo, useState } from "react"
import { ExternalLink, Pencil, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { fmtDay, parseDay } from "@/lib/dates"
import { callLinks, feedbackItems, knownPersonas, personStats } from "@/lib/research"
import { LinkChips } from "@/components/shared/links"
import { deletePerson, restorePerson, savePerson, useData } from "@/lib/store"
import type { Call, Person } from "@/lib/types"
import { FeatureChip, FeedbackRow, PersonAvatar, PickInput, ToneCounts } from "./feedback-bits"

/** Add or edit a person: name, persona, role, company, contact and notes about them. */
export function PersonEditor({ person, open, onOpenChange }: { person?: Person; open: boolean; onOpenChange: (o: boolean) => void }) {
  const data = useData()
  const [f, setF] = useState({ name: "", persona: "", role: "", company: "", contact: "", about: "" })
  useEffect(() => {
    if (open) setF({ name: person?.name ?? "", persona: person?.persona ?? "", role: person?.role ?? "", company: person?.company ?? "", contact: person?.contact ?? "", about: person?.about ?? "" })
  }, [open, person])
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }))
  const duplicate = Object.values(data.people).some((p) => p.id !== person?.id && p.name.toLowerCase() === f.name.trim().toLowerCase())
  const valid = f.name.trim() && !duplicate
  const calls = person ? Object.values(data.calls).filter((c) => c.personId === person.id).length : 0

  const save = () => {
    if (!valid) return
    savePerson({ name: f.name.trim(), persona: f.persona.trim(), role: f.role.trim(), company: f.company.trim(), contact: f.contact.trim(), about: f.about.trim() }, person?.id)
    toast.success(person ? "Person updated" : "Person added")
    onOpenChange(false)
  }
  const remove = () => {
    if (!person) return
    const removed = deletePerson(person.id)
    onOpenChange(false)
    if (removed) toast(`${person.name} deleted${calls ? ` with ${calls} call${calls === 1 ? "" : "s"}` : ""}`, { action: { label: "Undo", onClick: () => restorePerson(removed) } })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-3xl sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{person ? "Edit person" : "Add a person"}</DialogTitle>
          <DialogDescription>Someone you talk to in user research. Their persona groups them with similar people.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="person-name">Name</Label>
            <Input id="person-name" value={f.name} onChange={(e) => set("name")(e.target.value)} placeholder="e.g. Asha Rao" className="h-11 rounded-xl" />
            {duplicate && <p className="text-xs text-destructive">Someone with this name is already here.</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="person-persona">Persona</Label>
            <PickInput id="person-persona" value={f.persona} onChange={set("persona")} options={knownPersonas(data)} placeholder="e.g. Wedding photographer" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="person-role">Role</Label>
              <Input id="person-role" value={f.role} onChange={(e) => set("role")(e.target.value)} placeholder="e.g. Lead editor" className="h-11 rounded-xl" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="person-company">Company</Label>
              <Input id="person-company" value={f.company} onChange={(e) => set("company")(e.target.value)} placeholder="e.g. Golden Hour Studio" className="h-11 rounded-xl" />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="person-contact">Contact</Label>
            <Input id="person-contact" value={f.contact} onChange={(e) => set("contact")(e.target.value)} placeholder="Email, phone or profile link" className="h-11 rounded-xl" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="person-about">About them</Label>
            <Textarea id="person-about" value={f.about} onChange={(e) => set("about")(e.target.value)} rows={3} placeholder="Context worth remembering: setup, volume, tools they use…" className="rounded-xl" />
          </div>
          <DialogFooter className="gap-2 sm:justify-between">
            {person ? (
              <Button type="button" variant="ghost" className="rounded-full text-destructive hover:text-destructive" onClick={remove}>
                <Trash2 /> Delete{calls ? ` with ${calls} call${calls === 1 ? "" : "s"}` : ""}
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" className="rounded-full" disabled={!valid}>
              {person ? "Save" : "Add person"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

const contactHref = (c: string) => (/^https?:\/\//i.test(c) ? c : /^\S+@\S+\.\S+$/.test(c) ? `mailto:${c}` : /^\+?[\d\s()-]{7,}$/.test(c) ? `tel:${c.replace(/[^\d+]/g, "")}` : undefined)

/** A person's profile: who they are, what they keep saying, and every call with them. */
export function PersonProfile({ personId, onOpenChange, onEdit, onLogCall, onEditCall }: { personId: string | null; onOpenChange: (o: boolean) => void; onEdit: (p: Person) => void; onLogCall: (personId: string) => void; onEditCall: (c: Call) => void }) {
  const data = useData()
  const items = useMemo(() => feedbackItems(data), [data])
  const stats = personId ? personStats(data, items).find((s) => s.person.id === personId) : undefined
  const p = stats?.person
  const href = p?.contact ? contactHref(p.contact) : undefined

  return (
    <Dialog open={!!p} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto rounded-3xl p-5 sm:max-w-2xl sm:p-7">
        {p && stats && (
          <>
            <DialogHeader className="flex-row items-center gap-3 text-left">
              <PersonAvatar name={p.name} className="size-12 text-base" />
              <div className="min-w-0 flex-1">
                <DialogTitle className="text-xl [overflow-wrap:anywhere]">{p.name}</DialogTitle>
                <DialogDescription>{[p.role, p.company].filter(Boolean).join(" · ") || "No role or company yet"}</DialogDescription>
              </div>
            </DialogHeader>

            <div className="flex flex-wrap items-center gap-2 text-sm">
              {p.persona && <span className="rounded-full bg-secondary px-3 py-1 font-medium">{p.persona}</span>}
              {p.contact &&
                (href ? (
                  <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className="inline-flex items-center gap-1 text-primary-text hover:underline">
                    {p.contact} <ExternalLink className="size-3.5" />
                  </a>
                ) : (
                  <span className="text-muted-foreground">{p.contact}</span>
                ))}
            </div>
            {p.about && <p className="text-sm whitespace-pre-line text-muted-foreground [overflow-wrap:anywhere]">{p.about}</p>}

            <div className="grid grid-cols-2 gap-3 rounded-2xl bg-surface p-3 sm:grid-cols-[auto_auto_minmax(0,1fr)]">
              <div>
                <div className="eyebrow">Calls</div>
                <div className="text-2xl font-semibold">{stats.calls.length}</div>
              </div>
              <div>
                <div className="eyebrow">Last call</div>
                <div className="text-2xl font-semibold">{stats.last ? fmtDay(stats.last) : "–"}</div>
              </div>
              <div className="col-span-2 min-w-0 sm:col-span-1">
                <div className="eyebrow mb-1.5">What they talk about</div>
                <ToneCounts tones={stats.tones} />
                {stats.features.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {stats.features.slice(0, 6).map((f) => (
                      <FeatureChip key={f} name={f} />
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button className="rounded-full" onClick={() => onLogCall(p.id)}>
                <Plus /> Log a call with {p.name.split(" ")[0]}
              </Button>
              <Button variant="outline" className="rounded-full" onClick={() => onEdit(p)}>
                <Pencil /> Edit
              </Button>
            </div>

            <div className="space-y-4">
              <div className="eyebrow">Call history</div>
              {stats.calls.length ? (
                <ol className="space-y-5 border-l pl-4">
                  {stats.calls.map((c) => (
                    <li key={c.id} className="relative">
                      <span className="absolute top-1.5 -left-[21px] size-2.5 rounded-full bg-primary ring-4 ring-card" />
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-mono text-[11px] text-muted-foreground uppercase">
                          {fmtDay(c.date)} {parseDay(c.date).getFullYear()}
                        </span>
                        <span className="min-w-0 font-medium [overflow-wrap:anywhere]">{c.title || "Call"}</span>
                        {c.features.map((f) => (
                          <FeatureChip key={f} name={f} />
                        ))}
                        <Button variant="ghost" size="icon-sm" className="ml-auto size-7" aria-label="Edit call" onClick={() => onEditCall(c)}>
                          <Pencil />
                        </Button>
                      </div>
                      <LinkChips links={callLinks(c)} className="mt-1.5" />
                      <ul className="divide-y">
                        {items
                          .filter((i) => i.call.id === c.id)
                          .map((i) => (
                            <FeedbackRow key={i.point} item={i} showPerson={false} onCall={() => onEditCall(c)} />
                          ))}
                      </ul>
                      {c.notes && (
                      <details className="group/notes ">
                        <summary className="cursor-pointer list-none text-xs font-medium text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
                          <span className="group-open/notes:hidden">Show my notes</span>
                          <span className="hidden group-open/notes:inline">Hide my notes</span>
                        </summary>
                        <p className="mt-2 rounded-2xl bg-surface p-3 text-sm whitespace-pre-line text-muted-foreground [overflow-wrap:anywhere]">{c.notes}</p>
                      </details>
                    )}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-muted-foreground">No calls yet.</p>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
