import { useMemo, useState } from "react"
import { Archive, ArchiveRestore, Pencil } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { PALETTE } from "@/lib/colors"
import { fmtDayLong, fmtMinutes, inRange, quarterEnd, quarterStart } from "@/lib/dates"
import { updateProject, useData } from "@/lib/store"
import { cn } from "@/lib/utils"
import { PocAvatars } from "@/components/shared/poc-avatars"
import { useComposer } from "@/components/notes/composer-context"

export function ProjectsView() {
  const data = useData()
  const { open } = useComposer()
  const [editing, setEditing] = useState<string | null>(null)
  const q = quarterStart(new Date(), data.settings.quarterStartMonth)
  const stats = useMemo(() => {
    const m = new Map<string, { days: Set<string>; qDays: Set<string>; minutes: number; pocs: Set<string>; last: string; points: number }>()
    for (const n of Object.values(data.notes)) {
      const s = m.get(n.projectId) ?? { days: new Set(), qDays: new Set(), minutes: 0, pocs: new Set(), last: "", points: 0 }
      s.days.add(n.date)
      if (inRange(n.date, q, quarterEnd(q))) s.qDays.add(n.date)
      s.minutes += n.minutes ?? 0
      s.points += n.points.length
      n.pocs.forEach((p) => s.pocs.add(p))
      if (n.date > s.last) s.last = n.date
      m.set(n.projectId, s)
    }
    return m
  }, [data, q.getTime()]) // eslint-disable-line react-hooks/exhaustive-deps

  const projects = Object.values(data.projects).sort((a, b) => Number(a.archived) - Number(b.archived) || (stats.get(b.id)?.last ?? "").localeCompare(stats.get(a.id)?.last ?? ""))

  if (!projects.length) return <p className="rounded-2xl border border-dashed p-8 text-center text-muted-foreground">Projects appear here when you add notes with a new project title.</p>

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {projects.map((p) => {
        const s = stats.get(p.id)
        return (
          <Card key={p.id} className={cn("group animate-rise gap-0 overflow-hidden rounded-3xl py-0 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md", p.archived && "opacity-60")}>
            <div className="h-1.5" style={{ background: p.color }} />
            <CardContent className="space-y-4 p-5">
              <div className="flex items-start gap-3">
                <Popover>
                  <PopoverTrigger asChild>
                    <button className="mt-1 size-5 shrink-0 rounded-md ring-offset-2 ring-offset-card transition hover:ring-2 hover:ring-ring" style={{ background: p.color }} aria-label="Change colour" />
                  </PopoverTrigger>
                  <PopoverContent className="grid w-auto grid-cols-5 gap-2 p-3 max-md:gap-3" title="Project colour">
                    {PALETTE.map((c) => (
                      <button key={c} className={cn("size-7 rounded-lg transition-transform hover:scale-110 max-md:size-11 max-md:rounded-xl", c === p.color && "ring-2 ring-ring ring-offset-2 ring-offset-popover")} style={{ background: c }} onClick={() => updateProject(p.id, { color: c })} aria-label={`Colour ${c}`} />
                    ))}
                  </PopoverContent>
                </Popover>
                <div className="min-w-0 flex-1">
                  {editing === p.id ? (
                    <input
                      autoFocus
                      defaultValue={p.name}
                      className="w-full rounded-md border bg-background px-2 py-1 text-lg font-semibold outline-none focus:ring-2 focus:ring-ring/30"
                      onBlur={(e) => {
                        const v = e.target.value.trim()
                        if (v) updateProject(p.id, { name: v })
                        setEditing(null)
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") e.currentTarget.blur()
                        if (e.key === "Escape") setEditing(null)
                      }}
                    />
                  ) : (
                    <h3 className="truncate text-lg font-semibold">{p.name}</h3>
                  )}
                  <div className="text-xs text-muted-foreground">{s?.last ? `Last worked ${fmtDayLong(s.last).toLowerCase().startsWith("to") || fmtDayLong(s.last).toLowerCase().startsWith("ye") ? fmtDayLong(s.last).toLowerCase() : "on " + fmtDayLong(s.last)}` : "No notes yet"}</div>
                </div>
                {p.archived ? <Badge variant="secondary">Archived</Badge> : <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">Active</Badge>}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  ["This quarter", `${s?.qDays.size ?? 0}d`],
                  ["All time", `${s?.days.size ?? 0}d`],
                  ["Time", s?.minutes ? fmtMinutes(s.minutes) : "–"],
                ].map(([l, v]) => (
                  <div key={l} className="rounded-xl bg-muted/60 px-3 py-2">
                    <div className="text-lg font-semibold tabular-nums">{v}</div>
                    <div className="text-[11px] text-muted-foreground">{l}</div>
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between gap-2">
                {s?.pocs.size ? <PocAvatars names={[...s.pocs]} max={5} /> : <span className="text-xs text-muted-foreground">No POCs yet</span>}
                <div className="flex">
                  <Button variant="ghost" size="icon-sm" aria-label="Rename" onClick={() => setEditing(p.id)}>
                    <Pencil />
                  </Button>
                  <Button variant="ghost" size="icon-sm" aria-label={p.archived ? "Unarchive" : "Archive"} onClick={() => updateProject(p.id, { archived: !p.archived })}>
                    {p.archived ? <ArchiveRestore /> : <Archive />}
                  </Button>
                  {!p.archived && (
                    <Button size="sm" variant="secondary" className="rounded-full" onClick={() => open({ project: p.name })}>
                      Add notes
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
