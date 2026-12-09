import { Target } from "lucide-react"
import { Checkbox } from "@/components/ui/checkbox"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { sortGoals, type PointLink } from "@/lib/goals"
import { setPointGoal, useStore } from "@/lib/store"
import type { Goal, Note } from "@/lib/types"
import { cn } from "@/lib/utils"

/** "Customer, market & domain understanding" -> "Customer": short enough for a chip. */
export const shortGoal = (g: Goal) => g.title.split(/[,&(]/)[0].trim() || g.title

/** Chips under a point for the goals it counts toward. Dashed while the point is still an open action item. */
export function GoalChips({ links, pending }: { links: PointLink[]; pending: boolean }) {
  if (!links.length) return null
  return (
    <span className="mt-1 flex flex-wrap gap-1">
      {links.map((l) => (
        <span
          key={l.signal.id}
          title={`${l.goal.title} · ${l.signal.name}${pending ? " (counts once done)" : ""}`}
          className={cn(
            "inline-flex animate-pop items-center gap-1 rounded-full px-2 py-0.5 text-[11px] leading-tight text-muted-foreground",
            pending ? "border border-dashed border-muted-foreground/40" : "bg-secondary",
          )}
        >
          <Target className="size-3" />
          {shortGoal(l.goal)}
        </span>
      ))}
    </span>
  )
}

/** Target button on a point: link it to goal signals by hand, or unlink a wrong match. */
export function GoalPicker({ note, point, links, className }: { note: Note; point: string; links: PointLink[]; className?: string }) {
  const goals = useStore((s) => s.goals)
  const linked = new Set(links.map((l) => l.signal.id))
  const list = sortGoals(goals).filter((g) => g.signals.length)
  if (!list.length) return null
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Link to goals"
          title="Link to goals"
          className={cn(
            "mt-0.5 grid size-7 shrink-0 place-items-center rounded-full transition-colors md:size-6",
            links.length ? "bg-secondary text-foreground hover:bg-accent" : "text-muted-foreground/60 hover:bg-accent hover:text-foreground focus-visible:opacity-100 md:opacity-0 md:group-hover/pt:opacity-100",
            className,
          )}
        >
          <Target className="size-3.5" />
        </button>
      </PopoverTrigger>
      <PopoverContent title="Counts toward" align="end" className="w-80 p-0">
        <div className="max-h-80 overflow-y-auto p-2 max-md:max-h-none">
          {list.map((g) => (
            <div key={g.id} className="py-1">
              <div className="eyebrow px-2 py-1">{shortGoal(g)}</div>
              {g.signals.map((s) => (
                <label key={s.id} className="flex cursor-pointer items-start gap-2.5 rounded-lg px-2 py-2 text-sm hover:bg-accent/50 max-md:py-2.5">
                  <Checkbox checked={linked.has(s.id)} onCheckedChange={(c) => setPointGoal(note.id, point, s.id, !!c)} className="mt-0.5" />
                  <span className="min-w-0 flex-1">{s.name}</span>
                  {s.tag && <span className="font-mono text-[11px] text-muted-foreground">#{s.tag}</span>}
                </label>
              ))}
            </div>
          ))}
        </div>
        <p className="border-t px-4 py-2.5 text-xs text-muted-foreground">Linked automatically from keywords and #tags. Unticking keeps it off.</p>
      </PopoverContent>
    </Popover>
  )
}

