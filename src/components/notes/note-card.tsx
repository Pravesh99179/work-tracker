import { Clock, Pencil, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { fmtDayLong, fmtMinutes } from "@/lib/dates"
import { deleteNote, restoreNote, useStore } from "@/lib/store"
import type { Note } from "@/lib/types"
import { cn } from "@/lib/utils"
import { PocAvatars, ProjectDot } from "@/components/shared/poc-avatars"
import { useComposer } from "@/components/notes/composer-context"
import { SLATE } from "@/lib/colors"

export function NoteCard({ note, showDate, className }: { note: Note; showDate?: boolean; className?: string }) {
  const project = useStore((s) => s.projects[note.projectId])
  const { open } = useComposer()
  const remove = () => {
    const removed = deleteNote(note.id)
    if (removed) toast("Note deleted", { action: { label: "Undo", onClick: () => restoreNote(removed) } })
  }
  return (
    <article className={cn("group lift relative animate-rise overflow-hidden rounded-3xl border bg-card p-5 pt-6 shadow-sm", className)}>
      <span aria-hidden className="absolute inset-x-0 top-0 h-1.5" style={{ background: project?.color ?? SLATE }} />
      <header className="flex items-center gap-2">
        <ProjectDot color={project?.color ?? SLATE} />
        <h3 className="flex-1 truncate font-semibold">{project?.name ?? "Untitled project"}</h3>
        {showDate && <span className="font-mono text-[11px] text-muted-foreground uppercase">{fmtDayLong(note.date)}</span>}
        <div className="flex opacity-100 transition-opacity md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100">
          <Button variant="ghost" size="icon-sm" aria-label="Edit note" onClick={() => open({ note })}>
            <Pencil />
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label="Delete note" onClick={remove}>
            <Trash2 />
          </Button>
        </div>
      </header>
      <ul className="mt-2 space-y-1 pl-4.5 text-[15px] leading-relaxed">
        {note.points.map((p, i) => (
          <li key={i} className="relative before:absolute before:top-2.5 before:-left-3 before:size-1 before:rounded-full before:bg-muted-foreground/60">
            {p}
          </li>
        ))}
      </ul>
      {(note.pocs.length > 0 || note.minutes) && (
        <footer className="mt-3 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          {note.pocs.length > 0 && (
            <span className="inline-flex items-center gap-2">
              <PocAvatars names={note.pocs} />
              <span className="truncate">{note.pocs.join(", ")}</span>
            </span>
          )}
          {note.minutes ? (
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3.5" />
              {fmtMinutes(note.minutes)}
            </span>
          ) : null}
        </footer>
      )}
    </article>
  )
}
