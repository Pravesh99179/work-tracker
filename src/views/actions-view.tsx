import { useState } from "react"
import { ListTodo, Sparkles } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { ProjectDot } from "@/components/shared/poc-avatars"
import { useComposer } from "@/components/notes/composer-context"
import { SLATE } from "@/lib/colors"
import { fmtDayLong } from "@/lib/dates"
import { setActionDone, useData } from "@/lib/store"
import { syncConfigured, useSyncStatus } from "@/lib/sync"
import type { ActionItem, Note, Project } from "@/lib/types"
import { cn } from "@/lib/utils"

interface Row {
  action: ActionItem
  note: Note
}

/** Action items Claude pulled out of note points, grouped by project, newest note first. */
export function ActionsView() {
  const data = useData()
  const sync = useSyncStatus()
  const { open } = useComposer()
  const [showDone, setShowDone] = useState(false)

  const rows: Row[] = Object.values(data.notes)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
    .flatMap((note) => (note.actions ?? []).map((action) => ({ action, note })))
  const openRows = rows.filter((r) => !r.action.done)
  const doneRows = rows.filter((r) => r.action.done)

  const groups = new Map<string, Row[]>()
  for (const r of openRows) groups.set(r.note.projectId, [...(groups.get(r.note.projectId) ?? []), r])

  const item = ({ action, note }: Row, project?: Project) => (
    <div key={action.id} className="group flex animate-rise items-start gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-accent/40">
      <Checkbox checked={action.done} onCheckedChange={(c) => setActionDone(note.id, action.id, !!c)} className="mt-0.5 size-5 rounded-md" aria-label="Done" />
      <div className="min-w-0 flex-1">
        <div className={cn("font-medium transition-colors", action.done && "text-muted-foreground line-through")}>{action.text}</div>
        <button type="button" onClick={() => open({ note })} className="text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
          {project ? `${project.name} · ` : ""}from notes on {fmtDayLong(note.date)}
        </button>
      </div>
    </div>
  )

  const hint = !syncConfigured
    ? "Action items come from Claude, which needs cloud sync set up (see README)."
    : !sync.email
      ? "Sign in under Settings so Claude can tidy your points and find action items."
      : !data.settings.autoTidy
        ? "Auto-tidy is off in Settings. Use the ✨ button on a note to tidy it."
        : "Save a note and Claude will list its follow-ups here."

  return (
    <div className="space-y-5">
      {groups.size === 0 && (
        <Card className="rounded-3xl shadow-sm">
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
            <span className="grid size-12 animate-pop place-items-center rounded-2xl bg-primary text-primary-foreground">
              <ListTodo />
            </span>
            <p className="font-semibold">{rows.length ? "All caught up" : "No action items yet"}</p>
            <p className="max-w-sm text-sm text-muted-foreground">{rows.length ? "Every action item is done." : hint}</p>
          </CardContent>
        </Card>
      )}

      {[...groups].map(([projectId, list]) => {
        const project = data.projects[projectId]
        return (
          <Card key={projectId} className="min-w-0 rounded-3xl shadow-sm">
            <CardHeader className="flex items-center gap-2">
              <ProjectDot color={project?.color ?? SLATE} />
              <CardTitle className="flex-1 truncate">{project?.name ?? "Untitled project"}</CardTitle>
              <span className="font-mono text-xs text-muted-foreground">{list.length} open</span>
            </CardHeader>
            <CardContent className="space-y-1">{list.map((r) => item(r))}</CardContent>
          </Card>
        )
      })}

      {doneRows.length > 0 && (
        <Card className="min-w-0 rounded-3xl shadow-sm">
          <CardHeader className="flex items-center gap-2">
            <CardTitle className="flex-1">Done</CardTitle>
            <button type="button" className="text-sm text-muted-foreground hover:text-foreground" onClick={() => setShowDone((v) => !v)}>
              {showDone ? "Hide" : `Show ${doneRows.length}`}
            </button>
          </CardHeader>
          {showDone && <CardContent className="space-y-1">{doneRows.map((r) => item(r, data.projects[r.note.projectId]))}</CardContent>}
        </Card>
      )}

      {rows.length > 0 && (
        <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <Sparkles className="size-3" /> Found by Claude in your notes. Tap the source to open the note.
        </p>
      )}
    </div>
  )
}
