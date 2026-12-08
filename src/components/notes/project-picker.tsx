import { useMemo } from "react"
import { useStore } from "@/lib/store"
import { cn } from "@/lib/utils"
import { ProjectDot } from "@/components/shared/poc-avatars"

/** Type a project title, or tap a recent one. A new title creates the project on save. */
export function ProjectPicker({ value, onChange, autoFocus }: { value: string; onChange: (v: string) => void; autoFocus?: boolean }) {
  const projects = useStore((s) => s.projects)
  const notes = useStore((s) => s.notes)
  const recent = useMemo(() => {
    const last = new Map<string, string>()
    for (const n of Object.values(notes)) if ((last.get(n.projectId) ?? "") < n.date) last.set(n.projectId, n.date)
    return Object.values(projects)
      .filter((p) => !p.archived)
      .sort((a, b) => (last.get(b.id) ?? "").localeCompare(last.get(a.id) ?? "") || b.createdAt - a.createdAt)
      .slice(0, 6)
  }, [projects, notes])
  const match = Object.values(projects).find((p) => p.name.toLowerCase() === value.trim().toLowerCase())

  return (
    <div>
      <div className="relative">
        {match && <ProjectDot color={match.color} className="absolute top-1/2 left-3.5 -translate-y-1/2" />}
        <input
          autoFocus={autoFocus}
          value={value}
          list="wt-projects"
          onChange={(e) => onChange(e.target.value)}
          placeholder="Project title, e.g. Payments revamp"
          className={cn("h-12 w-full rounded-xl border bg-card px-3.5 text-lg font-medium outline-none transition-shadow placeholder:font-normal placeholder:text-muted-foreground/70 focus:border-ring focus:ring-[3px] focus:ring-ring/20", match && "pl-9")}
        />
        <datalist id="wt-projects">
          {Object.values(projects).map((p) => (
            <option key={p.id} value={p.name} />
          ))}
        </datalist>
        {value.trim() && !match && <span className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full bg-accent px-2 py-0.5 text-xs text-accent-foreground">New project</span>}
      </div>
      {recent.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {recent.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onChange(p.name)}
              className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm transition-all hover:-translate-y-px hover:bg-accent", match?.id === p.id && "border-primary bg-accent text-accent-foreground")}
            >
              <ProjectDot color={p.color} />
              {p.name}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
