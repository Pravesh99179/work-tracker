import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { fmtDayLong } from "@/lib/dates"
import type { Note } from "@/lib/types"
import { NoteComposer } from "./note-composer"

interface OpenArgs {
  note?: Note
  date?: string
  project?: string
}
const Ctx = createContext<{ open: (a?: OpenArgs) => void }>({ open: () => {} })
export const useComposer = () => useContext(Ctx)

/** One app-wide "Add notes" dialog, opened from the header, calendar, missed-day prompts and keyboard (N). */
export function ComposerProvider({ children }: { children: ReactNode }) {
  const [args, setArgs] = useState<OpenArgs | null>(null)
  const [key, setKey] = useState(0)
  const open = useCallback((a: OpenArgs = {}) => {
    setArgs(a)
    setKey((k) => k + 1)
  }, [])
  const value = useMemo(() => ({ open }), [open])
  const title = args?.note ? "Edit note" : args?.date ? `Notes for ${fmtDayLong(args.date).replace(/^Today$/, "today").replace(/^Yesterday$/, "yesterday")}` : "Add notes"

  return (
    <Ctx.Provider value={value}>
      {children}
      <Dialog open={!!args} onOpenChange={(o) => !o && setArgs(null)}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto rounded-3xl p-5 max-sm:top-auto max-sm:bottom-0 max-sm:max-w-full max-sm:translate-y-0 max-sm:rounded-b-none sm:max-w-xl sm:p-7">
          <DialogHeader>
            <DialogTitle className="text-xl">{title}</DialogTitle>
            <DialogDescription>Write a project title and a few pointers. The day is marked on your calendar automatically.</DialogDescription>
          </DialogHeader>
          {args && <NoteComposer key={key} note={args.note} date={args.date} projectName={args.project} autoFocus={!args.note} onSaved={() => setArgs(null)} />}
        </DialogContent>
      </Dialog>
    </Ctx.Provider>
  )
}
