import { useState } from "react"
import { ListTodo, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { ProjectDot } from "@/components/shared/poc-avatars"
import { useComposer } from "@/components/notes/composer-context"
import { noteActions, type ActionRow } from "@/lib/actions"
import { SLATE } from "@/lib/colors"
import { fmtDayLong } from "@/lib/dates"
import { setActionDone, setPointAction, useData } from "@/lib/store"
import type { Project } from "@/lib/types"
import { cn } from "@/lib/utils"

/** Follow-ups found in note points (free, on the device), grouped by project, newest note first. */
export function ActionsView() {
  const data = useData()
  const { open } = useComposer()
  const [showDone, setShowDone] = useState(false)
  const auto = data.settings.autoActions

  const rows: ActionRow[] = Object.values(data.notes)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
    .flatMap((note) => noteActions(note, auto))
  const openRows = rows.filter((r) => !r.done)
  const doneRows = rows.filter((r) => r.done)

  const groups = new Map<string, ActionRow[]>()
  for (const r of openRows) groups.set(r.note.projectId, [...(groups.get(r.note.projectId) ?? []), r])

  const item = (row: ActionRow, project?: Project) => (
    <div key={`${row.note.id}:${row.key}`} className="group flex animate-rise items-start gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-accent/40">
      <Checkbox checked={row.done} onCheckedChange={(c) => setActionDone(row.note.id, row.key, !!c)} className="mt-0.5 size-5 rounded-md" aria-label="Done" />
      <div className="min-w-0 flex-1">
        <div className={cn("font-medium transition-colors", row.done && "text-muted-foreground line-through")}>{row.text}</div>
        <button type="button" onClick={() => open({ note: row.note })} className="text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
          {project ? `${project.name} · ` : ""}from notes on {fmtDayLong(row.note.date)}
        </button>
      </div>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Not an action item"
        title="Not an action item"
        className="md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100"
        onClick={() => setPointAction(row.note.id, row.text, false)}
      >
        <X />
      </Button>
    </div>
  )

  const hint = auto
    ? "Write a point like “Send the deck to Priya by Friday”, or start one with [ ] or TODO, and it shows up here."
    : "Automatic detection is off in Settings. Start a point with [ ] or TODO, or tap the to-do icon on a point, to add one."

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
        <p className="text-center text-xs text-muted-foreground">
          Found in your notes on this device. ✕ removes a wrong one; the to-do icon on any point adds one.
        </p>
      )}
    </div>
  )
}
