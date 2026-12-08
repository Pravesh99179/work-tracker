import { useState } from "react"
import { Clock, ListTodo, Pencil, Sparkles, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { fmtDayLong, fmtMinutes } from "@/lib/dates"
import { deleteNote, restoreNote, useStore } from "@/lib/store"
import type { Note } from "@/lib/types"
import { cn } from "@/lib/utils"
import { PocAvatars, ProjectDot } from "@/components/shared/poc-avatars"
import { useComposer } from "@/components/notes/composer-context"
import { SLATE } from "@/lib/colors"
import { syncConfigured } from "@/lib/sync"
import { restoreOriginal, tidyNote } from "@/lib/tidy"

export function NoteCard({ note, showDate, className }: { note: Note; showDate?: boolean; className?: string }) {
  const project = useStore((s) => s.projects[note.projectId])
  const { open } = useComposer()
  const [showOriginal, setShowOriginal] = useState(false)
  const openActions = note.actions?.filter((a) => !a.done).length ?? 0
  const shown = showOriginal && note.rawPoints ? note.rawPoints : note.points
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
          {syncConfigured && (
            <Button variant="ghost" size="icon-sm" aria-label="Tidy points with Claude" title="Tidy points with Claude" onClick={() => void tidyNote(note.id)}>
              <Sparkles />
            </Button>
          )}
          <Button variant="ghost" size="icon-sm" aria-label="Edit note" onClick={() => open({ note })}>
            <Pencil />
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label="Delete note" onClick={remove}>
            <Trash2 />
          </Button>
        </div>
      </header>
      <ul className="mt-2 space-y-1 pl-4.5 text-[15px] leading-relaxed">
        {shown.map((p, i) => (
          <li key={i} className="relative before:absolute before:top-2.5 before:-left-3 before:size-1 before:rounded-full before:bg-muted-foreground/60">
            {p}
          </li>
        ))}
      </ul>
      {note.rawPoints && (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <Sparkles className="size-3" /> {showOriginal ? "As you typed it" : "Tidied by Claude"}
          </span>
          <button type="button" className="underline-offset-2 hover:text-foreground hover:underline" onClick={() => setShowOriginal((v) => !v)}>
            {showOriginal ? "Show tidied" : "Show original"}
          </button>
          {showOriginal && (
            <button type="button" className="underline-offset-2 hover:text-foreground hover:underline" onClick={() => { restoreOriginal(note.id); setShowOriginal(false) }}>
              Keep original
            </button>
          )}
        </div>
      )}
      {(note.pocs.length > 0 || note.minutes || openActions > 0) && (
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
          {openActions > 0 && (
            <a href="#actions" className="inline-flex items-center gap-1 rounded-full bg-primary/25 px-2 py-0.5 font-medium text-foreground transition-colors hover:bg-primary/40">
              <ListTodo className="size-3.5" />
              {openActions} action item{openActions > 1 ? "s" : ""}
            </a>
          )}
        </footer>
      )}
    </article>
  )
}
