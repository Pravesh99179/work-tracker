import { useMemo, useState } from "react"
import { Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import { sortNotes } from "@/lib/insights"
import { useData } from "@/lib/store"
import { cn } from "@/lib/utils"
import { MonthCalendar } from "@/components/calendar/month-calendar"
import { NoteCard } from "@/components/notes/note-card"
import { ProjectDot } from "@/components/shared/poc-avatars"

export function CalendarView() {
  const data = useData()
  const [q, setQ] = useState("")
  const [project, setProject] = useState<string>("")
  const notes = useMemo(() => {
    const s = q.trim().toLowerCase()
    return sortNotes(Object.values(data.notes)).filter(
      (n) => (!project || n.projectId === project) && (!s || [data.projects[n.projectId]?.name, ...n.points, ...n.pocs].join(" ").toLowerCase().includes(s)),
    )
  }, [data, q, project])
  const projects = Object.values(data.projects).filter((p) => !p.archived)

  return (
    <div className="space-y-8">
      <MonthCalendar />
      <section>
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-semibold">All notes</h2>
          <div className="relative ml-auto w-full sm:w-80">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search projects, points, POCs" className="h-10 rounded-full pl-9 text-base" />
          </div>
        </div>
        <div className="-mx-1 mb-4 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
          <button onClick={() => setProject("")} className={cn("h-8 shrink-0 rounded-full border px-3 text-sm transition-colors", !project ? "border-foreground bg-foreground text-background" : "bg-card hover:bg-accent")}>
            All
          </button>
          {projects.map((p) => (
            <button key={p.id} onClick={() => setProject(p.id === project ? "" : p.id)} className={cn("inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors", project === p.id ? "border-foreground bg-foreground text-background" : "bg-card hover:bg-accent")}>
              <ProjectDot color={p.color} />
              {p.name}
            </button>
          ))}
        </div>
        {notes.length ? (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {notes.slice(0, 60).map((n) => (
              <NoteCard key={n.id} note={n} showDate />
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed p-6 text-center text-muted-foreground">{q || project ? "No notes match." : "No notes yet."}</p>
        )}
      </section>
    </div>
  )
}
