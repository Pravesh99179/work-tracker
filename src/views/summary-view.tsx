import { useMemo, useState } from "react"
import { ChevronLeft, ChevronRight, Copy } from "lucide-react"
import { toast } from "sonner"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { fmtDay, fmtMinutes, quarterLabel, quarterStart, shiftQuarter } from "@/lib/dates"
import { summarize, summaryText } from "@/lib/insights"
import { updateSettings, useData } from "@/lib/store"
import { pocColor, SLATE } from "@/lib/colors"
import { PocAvatars, ProjectDot } from "@/components/shared/poc-avatars"
import { CountUp } from "@/components/shared/count-up"

export function SummaryView() {
  const data = useData()
  const sm = data.settings.quarterStartMonth
  const [offset, setOffset] = useState(0)
  const q = shiftQuarter(quarterStart(new Date(), sm), offset)
  const s = useMemo(() => summarize(data, q), [data, q.getTime()]) // eslint-disable-line react-hooks/exhaustive-deps
  const name = (id: string) => data.projects[id]?.name ?? "Untitled project"
  const color = (id: string) => data.projects[id]?.color ?? SLATE
  const totalDays = s.projects.reduce((a, p) => a + p.days, 0) || 1

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText(data, quarterLabel(q, sm, true), s))
      toast.success("Summary copied", { description: "Paste it into your review doc or email." })
    } catch {
      toast.error("Your browser blocked copying")
    }
  }

  const kpis = [
    { label: "Projects", value: s.projects.length, sub: s.projects[0] ? `Most days: ${name(s.projects[0].projectId)}` : "None yet" },
    { label: "Active days", value: s.activeDays, sub: s.minutes ? `${fmtMinutes(s.minutes)} of time logged` : "Days with at least one note" },
    { label: "POCs", value: s.pocs.length, sub: s.pocs[0] ? `Most often: ${s.pocs[0].name}` : "None recorded" },
    { label: "Pieces of work", value: s.points, sub: `Across ${s.notes.length} notes` },
  ]

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 rounded-full border bg-card p-1 shadow-xs">
          <Button variant="ghost" size="icon-sm" className="rounded-full" aria-label="Previous quarter" onClick={() => setOffset(offset - 1)}>
            <ChevronLeft />
          </Button>
          <span className="min-w-32 text-center font-semibold">{quarterLabel(q, sm)}</span>
          <Button variant="ghost" size="icon-sm" className="rounded-full" aria-label="Next quarter" onClick={() => setOffset(offset + 1)} disabled={offset >= 0}>
            <ChevronRight />
          </Button>
        </div>
        <ToggleGroup type="single" variant="outline" value={String(sm)} onValueChange={(v) => v && (updateSettings({ quarterStartMonth: Number(v) }), setOffset(0))} className="rounded-full bg-card">
          <ToggleGroupItem value="0" className="rounded-l-full px-4">
            Jan–Dec
          </ToggleGroupItem>
          <ToggleGroupItem value="3" className="rounded-r-full px-4">
            Apr–Mar (FY)
          </ToggleGroupItem>
        </ToggleGroup>
        <Button className="ml-auto rounded-full" onClick={copy} disabled={!s.notes.length}>
          <Copy /> Copy summary
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">{quarterLabel(q, sm, true)}</p>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((k) => (
          <Card key={k.label} className="gap-1 rounded-2xl py-4 shadow-sm transition-transform hover:-translate-y-0.5">
            <CardContent className="px-4">
              <div className="text-sm text-muted-foreground">{k.label}</div>
              <div className="my-1 text-3xl font-semibold tracking-tight">
                <CountUp value={k.value} />
              </div>
              <div className="truncate text-xs text-muted-foreground">{k.sub}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card className="min-w-0 rounded-3xl shadow-sm">
          <CardHeader>
            <CardTitle>Where your days went</CardTitle>
            <p className="text-sm text-muted-foreground">Share of active days per project. Open a project for its POCs and every point you wrote.</p>
          </CardHeader>
          <CardContent>
            <div className="mb-4 flex h-3 gap-0.5 overflow-hidden rounded-full bg-muted">
              {s.projects.map((p) => (
                <span key={p.projectId} className="h-full transition-all duration-700" style={{ flexGrow: p.days, background: color(p.projectId) }} title={`${name(p.projectId)}: ${p.days} days`} />
              ))}
            </div>
            {s.projects.length ? (
              <Accordion type="multiple">
                {s.projects.map((p) => (
                  <AccordionItem key={p.projectId} value={p.projectId}>
                    <AccordionTrigger className="items-center hover:no-underline">
                      <span className="flex min-w-0 flex-1 items-center gap-2.5">
                        <ProjectDot color={color(p.projectId)} />
                        <span className="truncate font-medium">{name(p.projectId)}</span>
                      </span>
                      <span className="mr-2 text-xs text-muted-foreground max-sm:hidden">{Math.round((p.days / totalDays) * 100)}%</span>
                      <span className="shrink-0 text-sm font-semibold whitespace-nowrap tabular-nums">
                        {p.days}d{p.minutes ? ` · ${fmtMinutes(p.minutes)}` : ""}
                      </span>
                    </AccordionTrigger>
                    <AccordionContent className="pl-5">
                      <div className="mb-3 flex flex-wrap gap-1.5">
                        {[...p.pocs.entries()].sort((a, b) => b[1] - a[1]).map(([poc, n]) => (
                          <span key={poc} className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs">
                            <span className="size-2 rounded-full" style={{ background: pocColor(poc) }} />
                            {poc} · {n} {n > 1 ? "notes" : "note"}
                          </span>
                        ))}
                        {!p.pocs.size && <span className="text-xs text-muted-foreground">No POCs recorded</span>}
                      </div>
                      <ol className="space-y-2 border-l pl-4">
                        {[...p.notes].reverse().map((n) => (
                          <li key={n.id}>
                            <span className="text-xs text-muted-foreground">{fmtDay(n.date)}</span>
                            <ul className="list-disc pl-4 text-[15px]">
                              {n.points.map((pt, i) => (
                                <li key={i}>{pt}</li>
                              ))}
                            </ul>
                          </li>
                        ))}
                      </ol>
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            ) : (
              <p className="py-6 text-center text-muted-foreground">No notes in this quarter.</p>
            )}
          </CardContent>
        </Card>

        <Card className="min-w-0 rounded-3xl shadow-sm">
          <CardHeader>
            <CardTitle>POCs</CardTitle>
            <p className="text-sm text-muted-foreground">People you worked with, by days together.</p>
          </CardHeader>
          <CardContent className="space-y-1">
            {s.pocs.map((p) => (
              <div key={p.name} className="flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-accent/50">
                <PocAvatars names={[p.name]} />
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{p.name}</div>
                  <div className="truncate text-xs text-muted-foreground">{[...p.projects].map(name).join(", ")}</div>
                </div>
                <span className="text-sm font-semibold tabular-nums">{p.days}d</span>
              </div>
            ))}
            {!s.pocs.length && <p className="py-6 text-center text-muted-foreground">No POCs recorded this quarter.</p>}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
