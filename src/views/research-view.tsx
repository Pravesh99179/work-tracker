import { useMemo, useState } from "react"
import { Copy, MessagesSquare, Pencil, Plus, Search, Trash2, UserPlus, X } from "lucide-react"
import { toast } from "sonner"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { CountUp } from "@/components/shared/count-up"
import { CallEditor, type CallTarget } from "@/components/research/call-editor"
import { FeatureChip, FeedbackRow, PersonAvatar, ToneBadge, ToneBar, ToneCounts, TONE_BAR } from "@/components/research/feedback-bits"
import { PersonEditor, PersonProfile } from "@/components/research/person-dialogs"
import { LinkChips } from "@/components/shared/links"
import { addDays, fmtDay, ymd } from "@/lib/dates"
import { callLinks, featureKey, feedbackItems, featureGroups, featureReportText, knownPersonas, matches, personStats, TONE_PLURAL, TONES, type FeatureGroup, type FeedbackItem } from "@/lib/research"
import { deleteCall, restoreCall, useData } from "@/lib/store"
import type { Person, Tone } from "@/lib/types"
import { cn } from "@/lib/utils"

type Tab = "features" | "people" | "calls"
const TABS: { id: Tab; label: string }[] = [
  { id: "features", label: "By feature" },
  { id: "people", label: "People" },
  { id: "calls", label: "Calls" },
]
const NO_PERSONA = "\u0000none"

/** User research: everyone you've talked to, their calls, and their feedback by feature. */
export function ResearchView() {
  const data = useData()
  const [tab, setTab] = useState<Tab>("features")
  const [q, setQ] = useState("")
  const [persona, setPersona] = useState<string | null>(null)
  const [tone, setTone] = useState<Tone | null>(null)
  const [openFeatures, setOpenFeatures] = useState<string[]>([])
  const [callEdit, setCallEdit] = useState<CallTarget | null>(null)
  const [personEdit, setPersonEdit] = useState<Person | "new" | null>(null)
  const [profile, setProfile] = useState<string | null>(null)

  const all = useMemo(() => feedbackItems(data), [data])
  const personas = useMemo(() => knownPersonas(data), [data])
  const hasUnsorted = Object.values(data.people).some((p) => !p.persona.trim())
  const inPersona = (p?: Person) => !persona || (persona === NO_PERSONA ? !p?.persona.trim() : p?.persona.trim() === persona)

  const scoped = all.filter((i) => inPersona(i.person) && matches(i, q))
  const filtered = scoped.filter((i) => !tone || i.tone === tone)
  const groups = featureGroups(filtered)
  const loudest = useMemo(() => featureGroups(all).filter((g) => g.key).slice(0, 5), [all])
  const loudMax = Math.max(1, ...loudest.map((g) => g.items.length))

  const people = useMemo(() => personStats(data, all), [data, all])
  const shownPeople = people.filter((s) => {
    if (!inPersona(s.person)) return false
    if (!q) return true
    const hay = [s.person.name, s.person.persona, s.person.role, s.person.company, s.person.about, ...s.features].join(" ").toLowerCase()
    return q.toLowerCase().split(/\s+/).every((w) => hay.includes(w)) || scoped.some((i) => i.call.personId === s.person.id)
  })
  const callIds = [...new Set(filtered.map((i) => i.call.id))]
  const shownCalls = callIds.map((id) => data.calls[id])

  const totalCalls = Object.keys(data.calls).length
  const monthAgo = ymd(addDays(new Date(), -30))
  const recentCalls = Object.values(data.calls).filter((c) => c.date >= monthAgo).length
  const lastCall = Object.values(data.calls).reduce((m, c) => (c.date > m ? c.date : m), "")
  const empty = !totalCalls && !Object.keys(data.people).length
  const filtering = !!(q || persona || tone)

  const openCall = (i: FeedbackItem) => setCallEdit({ call: i.call })
  const copy = async (g: FeatureGroup) => {
    try {
      await navigator.clipboard.writeText(featureReportText(g))
      toast.success(`Feedback on ${g.name} copied`, { description: "Grouped by pain points, asks, love and notes, with who said it." })
    } catch {
      toast.error("Your browser blocked copying")
    }
  }
  const removeCall = (id: string) => {
    const removed = deleteCall(id)
    if (removed) toast("Call deleted", { action: { label: "Undo", onClick: () => restoreCall(removed) } })
  }
  const jumpTo = (key: string) => {
    setTab("features")
    setTone(null)
    setOpenFeatures((o) => [...new Set([...o, key])])
    requestAnimationFrame(() => document.getElementById(`feature-${key}`)?.scrollIntoView({ behavior: "smooth", block: "start" }))
  }

  const chip = (active: boolean) => cn("inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm transition-all duration-300 ease-spring hover:-translate-y-px", active ? "border-primary-edge bg-primary font-semibold text-primary-foreground" : "bg-card hover:bg-accent")

  if (empty)
    return (
      <>
        <Card className="rounded-3xl shadow-sm">
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <span className="grid size-14 animate-pop place-items-center rounded-2xl bg-primary text-primary-foreground">
              <MessagesSquare />
            </span>
            <p className="text-lg font-semibold">One place for every user call</p>
            <p className="max-w-md text-sm text-muted-foreground">
              Log who you talked to and write your notes the way you'd jot them down. They're laid out into pain points, asks, love and notes, filed under the features they're about, so you can pull up everything people said about a feature in one tap.
            </p>
            <div className="paper w-full max-w-md rounded-2xl border bg-surface px-4 py-2 text-left font-mono text-[13px] leading-[40px]">
              Shoots 40 weddings a year. Culling takes her a whole evening. Loves the export to Lightroom but the settings are confusing. Would love face grouping.
            </div>
            <div className="mt-2 flex flex-wrap justify-center gap-2">
              <Button size="lg" onClick={() => setCallEdit({})}>
                <Plus /> Log your first call
              </Button>
              <Button variant="outline" size="lg" onClick={() => setPersonEdit("new")}>
                <UserPlus /> Add a person
              </Button>
            </div>
          </CardContent>
        </Card>
        <CallEditor target={callEdit} onOpenChange={(o) => !o && setCallEdit(null)} />
        <PersonEditor person={undefined} open={personEdit !== null} onOpenChange={(o) => !o && setPersonEdit(null)} />
      </>
    )

  return (
    <div className="space-y-5">
      {/* Hero: how much research there is, and the features people bring up most. */}
      <Card className="hero-glow lift relative overflow-hidden rounded-3xl border-0 bg-hero text-hero-foreground shadow-sm">
        <CardContent className="grid gap-6 px-6 py-2 md:grid-cols-[auto_minmax(0,1fr)] md:items-start md:gap-10">
          <div>
            <div className="eyebrow text-hero-foreground/70">People talked to</div>
            <div className="text-5xl font-semibold tracking-tight">
              <CountUp value={Object.keys(data.people).length} />
            </div>
            <div className="mt-2 space-y-0.5 text-sm text-hero-foreground/80">
              <div>
                {totalCalls} call{totalCalls === 1 ? "" : "s"} · {personas.length} persona{personas.length === 1 ? "" : "s"}
              </div>
              <div>{all.length} pieces of feedback</div>
              <div>{lastCall ? `${recentCalls} in the last 30 days · last ${fmtDay(lastCall)}` : "No calls yet"}</div>
            </div>
          </div>
          <div className="min-w-0">
            <div className="eyebrow mb-2 text-hero-foreground/70">Most mentioned</div>
            {loudest.length ? (
              <ul className="space-y-2">
                {loudest.map((g) => (
                  <li key={g.key}>
                    <button type="button" onClick={() => jumpTo(g.key)} className="grid w-full grid-cols-[minmax(0,8rem)_minmax(0,1fr)_2rem] items-center gap-3 text-left text-sm hover:text-hero-foreground sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_2rem]">
                      <span className="truncate">{g.name}</span>
                      <ToneBar tones={g.tones} max={loudMax} className="h-2 bg-hero-foreground/10" noteClass="bg-hero-foreground/35" />
                      <span className="text-right font-mono text-xs tabular-nums">{g.items.length}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-hero-foreground/70">Add features to a call, or #tags to points, to see them here.</p>
            )}
            <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-hero-foreground/70">
              {TONES.map((t) => (
                <span key={t} className="inline-flex items-center gap-1.5">
                  <span className={cn("size-2 rounded-full", t === "note" ? "bg-hero-foreground/35" : TONE_BAR[t])} />
                  {TONE_PLURAL[t]}
                </span>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 rounded-full border bg-card p-1 shadow-xs" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} type="button" onClick={() => setTab(t.id)} className={cn("h-8 rounded-full px-3.5 text-sm font-medium transition-all duration-300 ease-spring", tab === t.id ? "bg-primary text-primary-foreground shadow-[0_2px_0_0_var(--primary-edge)]" : "text-muted-foreground hover:text-foreground")}>
              {t.label}
            </button>
          ))}
        </div>
        <div className="relative min-w-44 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search people, features, feedback" aria-label="Search research" className="h-10 w-full rounded-full border bg-card pr-9 pl-10 text-base outline-none transition-shadow placeholder:text-muted-foreground/70 focus:border-ring focus:ring-[3px] focus:ring-ring/20" />
          {q && (
            <button type="button" aria-label="Clear search" onClick={() => setQ("")} className="absolute top-1/2 right-2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-accent">
              <X className="size-4" />
            </button>
          )}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="rounded-full" onClick={() => setPersonEdit("new")}>
            <UserPlus /> <span className="max-sm:hidden">Add person</span>
          </Button>
          <Button className="rounded-full" onClick={() => setCallEdit({})}>
            <Plus /> Log call
          </Button>
        </div>
      </div>

      {/* Filters: persona, then feedback type */}
      <div className="-mx-4 space-y-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        {(personas.length > 0 || hasUnsorted) && (
          <div className="flex gap-1.5">
            <button type="button" className={chip(!persona)} onClick={() => setPersona(null)}>
              All personas
            </button>
            {personas.map((p) => (
              <button key={p} type="button" className={chip(persona === p)} onClick={() => setPersona(persona === p ? null : p)}>
                {p}
              </button>
            ))}
            {hasUnsorted && personas.length > 0 && (
              <button type="button" className={chip(persona === NO_PERSONA)} onClick={() => setPersona(persona === NO_PERSONA ? null : NO_PERSONA)}>
                No persona
              </button>
            )}
          </div>
        )}
        {tab !== "people" && (
          <div className="flex gap-1.5">
            {TONES.map((t) => {
              const n = scoped.filter((i) => i.tone === t).length
              return (
                <button key={t} type="button" className={chip(tone === t)} onClick={() => setTone(tone === t ? null : t)} aria-pressed={tone === t}>
                  <span className={cn("size-2 rounded-full", TONE_BAR[t])} />
                  {TONE_PLURAL[t]} <span className="font-mono text-xs opacity-70">{n}</span>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {tab === "features" && (
        <Card className="min-w-0 rounded-3xl shadow-sm">
          <CardHeader>
            <CardTitle>Feedback by feature</CardTitle>
            <p className="text-sm text-muted-foreground">Every point from your calls, filed under its features. Tap a type to correct it. Copy a feature's feedback for a spec or a review.</p>
          </CardHeader>
          <CardContent>
            {groups.length ? (
              <Accordion type="multiple" value={openFeatures} onValueChange={setOpenFeatures}>
                {groups.map((g) => (
                  <AccordionItem key={g.key || "none"} value={g.key || "none"} id={`feature-${g.key || "none"}`} className="scroll-mt-4">
                    <AccordionTrigger className="items-center gap-3 hover:no-underline">
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-baseline gap-x-2">
                          <span className={cn("truncate font-medium", !g.key && "text-muted-foreground")}>{g.name}</span>
                          <span className="text-xs text-muted-foreground">
                            {g.people} {g.people === 1 ? "person" : "people"} · last {fmtDay(g.last)}
                          </span>
                        </span>
                        <ToneBar tones={g.tones} className="mt-2 bg-muted" />
                      </span>
                      <ToneCounts tones={g.tones} className="max-md:hidden" />
                      <span className="w-8 shrink-0 text-right text-sm font-semibold tabular-nums">{g.items.length}</span>
                    </AccordionTrigger>
                    <AccordionContent className="space-y-4">
                      <div className="flex flex-wrap items-center gap-2">
                        {g.personas.map((p) => (
                          <span key={p} className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium">
                            {p}
                          </span>
                        ))}
                        <Button variant="outline" size="sm" className="ml-auto rounded-full" onClick={() => copy(g)}>
                          <Copy /> Copy feedback
                        </Button>
                      </div>
                      {TONES.filter((t) => g.tones[t]).map((t) => (
                        <div key={t}>
                          <div className="eyebrow flex items-center gap-2">
                            <ToneBadge tone={t} label={false} className="h-5 px-1.5" />
                            {TONE_PLURAL[t]} · {g.tones[t]}
                          </div>
                          <ul className="divide-y">
                            {g.items
                              .filter((i) => i.tone === t)
                              .map((i, n) => (
                                <FeedbackRow key={`${i.call.id}:${i.key}:${n}`} item={i} showFeatures={false} onPerson={setProfile} onCall={openCall} />
                              ))}
                          </ul>
                        </div>
                      ))}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            ) : (
              <NoMatch filtering={filtering} />
            )}
          </CardContent>
        </Card>
      )}

      {tab === "people" &&
        (shownPeople.length ? (
          <div className="space-y-6">
            {[...personas, ""]
              .map((p) => ({ persona: p, list: shownPeople.filter((s) => (p ? s.person.persona.trim() === p : !s.person.persona.trim())) }))
              .filter((g) => g.list.length)
              .map((g) => (
                <section key={g.persona || "none"} className="space-y-3">
                  <h2 className="eyebrow">
                    {g.persona || "No persona"} · {g.list.length} {g.list.length === 1 ? "person" : "people"}
                  </h2>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {g.list.map((s) => (
                      <button key={s.person.id} type="button" onClick={() => setProfile(s.person.id)} className="lift flex min-w-0 animate-rise flex-col gap-3 rounded-3xl border bg-card p-4 text-left shadow-sm">
                        <span className="flex items-center gap-3">
                          <PersonAvatar name={s.person.name} className="size-10" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-semibold">{s.person.name}</span>
                            <span className="block truncate text-sm text-muted-foreground">{[s.person.role, s.person.company].filter(Boolean).join(" · ") || "Tap to add details"}</span>
                          </span>
                        </span>
                        <span className="font-mono text-[11px] text-muted-foreground uppercase">
                          {s.calls.length} call{s.calls.length === 1 ? "" : "s"}
                          {s.last && ` · last ${fmtDay(s.last)}`}
                        </span>
                        <ToneCounts tones={s.tones} />
                        {s.features.length > 0 && (
                          <span className="flex flex-wrap gap-1">
                            {s.features.slice(0, 3).map((f) => (
                              <FeatureChip key={f} name={f} />
                            ))}
                            {s.features.length > 3 && <span className="text-xs text-muted-foreground">+{s.features.length - 3}</span>}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </section>
              ))}
          </div>
        ) : (
          <Card className="rounded-3xl shadow-sm">
            <CardContent>
              <NoMatch filtering={filtering} />
            </CardContent>
          </Card>
        ))}

      {tab === "calls" &&
        (shownCalls.length ? (
          <div className="space-y-3">
            {shownCalls.map((c) => {
              const person = data.people[c.personId]
              const points = filtered.filter((i) => i.call.id === c.id)
              return (
                <Card key={c.id} className="group min-w-0 animate-rise gap-3 rounded-3xl py-5 shadow-sm">
                  <CardHeader className="flex flex-row items-center gap-3 px-5">
                    <button type="button" onClick={() => person && setProfile(person.id)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
                      <PersonAvatar name={person?.name ?? "?"} />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold hover:underline">{person?.name ?? "Unknown"}</span>
                        <span className="block truncate text-xs text-muted-foreground">{[person?.persona, person?.company].filter(Boolean).join(" · ")}</span>
                      </span>
                    </button>
                    <span className="shrink-0 font-mono text-[11px] text-muted-foreground uppercase">{fmtDay(c.date)}</span>
                    <span className="-mr-2 flex shrink-0 gap-0.5 md:opacity-0 md:transition-opacity md:group-focus-within:opacity-100 md:group-hover:opacity-100">
                      <Button variant="ghost" size="icon-sm" aria-label="Edit call" onClick={() => setCallEdit({ call: c })}>
                        <Pencil />
                      </Button>
                      <Button variant="ghost" size="icon-sm" aria-label="Delete call" onClick={() => removeCall(c.id)}>
                        <Trash2 />
                      </Button>
                    </span>
                  </CardHeader>
                  <CardContent className="px-5">
                    {c.title && <p className="mb-2 text-sm font-medium [overflow-wrap:anywhere]">{c.title}</p>}
                    <LinkChips links={callLinks(c)} className="mb-2" />
                    {c.features.length > 0 && (
                      <div className="mb-1 flex flex-wrap gap-1">
                        {c.features.map((f) => (
                          <FeatureChip key={f} name={f} />
                        ))}
                      </div>
                    )}
                    <ul className="divide-y">
                      {points.map((i, n) => (
                        <FeedbackRow key={`${i.key}:${n}`} item={i} showPerson={false} showFeatures={i.features.map((f) => f.key).join() !== c.features.map(featureKey).join()} onCall={openCall} />
                      ))}
                    </ul>
                    {c.notes && (
                      <details className="group/notes mt-2">
                        <summary className="cursor-pointer list-none text-xs font-medium text-muted-foreground hover:text-foreground [&::-webkit-details-marker]:hidden">
                          <span className="group-open/notes:hidden">Show my notes</span>
                          <span className="hidden group-open/notes:inline">Hide my notes</span>
                        </summary>
                        <p className="mt-2 rounded-2xl bg-surface p-3 text-sm whitespace-pre-line text-muted-foreground [overflow-wrap:anywhere]">{c.notes}</p>
                      </details>
                    )}
                  </CardContent>
                </Card>
              )
            })}
          </div>
        ) : (
          <Card className="rounded-3xl shadow-sm">
            <CardContent>
              <NoMatch filtering={filtering} />
            </CardContent>
          </Card>
        ))}

      <CallEditor target={callEdit} onOpenChange={(o) => !o && setCallEdit(null)} />
      <PersonEditor person={personEdit && personEdit !== "new" ? personEdit : undefined} open={personEdit !== null} onOpenChange={(o) => !o && setPersonEdit(null)} />
      <PersonProfile
        personId={profile}
        onOpenChange={(o) => !o && setProfile(null)}
        onEdit={(p) => setPersonEdit(p)}
        onLogCall={(personId) => setCallEdit({ personId })}
        onEditCall={(call) => setCallEdit({ call })}
      />
    </div>
  )
}

function NoMatch({ filtering }: { filtering: boolean }) {
  return <p className="py-8 text-center text-sm text-muted-foreground">{filtering ? "Nothing matches these filters." : "No feedback yet. Log a call to start."}</p>
}
