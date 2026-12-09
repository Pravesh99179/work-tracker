import { useEffect, useState } from "react"
import { Plus, Trash2, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { deleteGoal, restoreGoal, saveGoal } from "@/lib/store"
import type { Goal } from "@/lib/types"

interface DraftSignal {
  id: string
  name: string
  target: string
  tag: string
  keywords: string
}

const blank = (): DraftSignal => ({ id: crypto.randomUUID(), name: "", target: "1", tag: "", keywords: "" })
const cleanTag = (t: string) => t.trim().toLowerCase().replace(/^#+/, "").replace(/[^a-z0-9-]/g, "")

/** Add or edit a goal: title, description and its measurable signals (target, #tag, keywords). */
export function GoalEditor({ goal, open, onOpenChange }: { goal?: Goal; open: boolean; onOpenChange: (o: boolean) => void }) {
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [signals, setSignals] = useState<DraftSignal[]>([])

  useEffect(() => {
    if (!open) return
    setTitle(goal?.title ?? "")
    setDescription(goal?.description ?? "")
    setSignals(goal ? goal.signals.map((s) => ({ id: s.id, name: s.name, target: String(s.target), tag: s.tag, keywords: s.keywords.join(", ") })) : [blank()])
  }, [open, goal])

  const patch = (id: string, p: Partial<DraftSignal>) => setSignals((list) => list.map((s) => (s.id === id ? { ...s, ...p } : s)))
  const valid = title.trim() && signals.some((s) => s.name.trim())

  const save = () => {
    if (!valid) return
    saveGoal({
      id: goal?.id,
      title: title.trim(),
      description: description.trim(),
      signals: signals
        .filter((s) => s.name.trim())
        .map((s) => ({
          id: s.id,
          name: s.name.trim(),
          target: Math.max(0, Math.round(Number(s.target) || 0)),
          tag: cleanTag(s.tag),
          keywords: s.keywords.split(",").map((k) => k.trim()).filter(Boolean),
        })),
    })
    toast.success(goal ? "Goal updated" : "Goal added", { description: "Your notes are linked again with the new keywords." })
    onOpenChange(false)
  }

  const remove = () => {
    if (!goal) return
    const removed = deleteGoal(goal.id)
    onOpenChange(false)
    if (removed) toast("Goal deleted", { action: { label: "Undo", onClick: () => restoreGoal(removed) } })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-3xl sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{goal ? "Edit goal" : "New goal"}</DialogTitle>
          <DialogDescription>A goal is measured by its signals. Each signal says what counts as one piece of evidence and how many you need this quarter.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="goal-title">Goal</Label>
            <Input id="goal-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Design debt, quality & continuous improvement" className="h-11 rounded-xl" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="goal-desc">What good looks like</Label>
            <Textarea id="goal-desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} className="rounded-xl" />
          </div>

          <div className="space-y-3">
            <Label>Signals</Label>
            {signals.map((s, i) => (
              <div key={s.id} className="space-y-2.5 rounded-2xl border bg-surface p-3">
                <div className="flex items-center gap-2">
                  <Input aria-label={`Signal ${i + 1} name`} value={s.name} onChange={(e) => patch(s.id, { name: e.target.value })} placeholder="What counts as one, e.g. Debt fixed and verified" className="h-10 flex-1 rounded-xl bg-card" />
                  <Button type="button" variant="ghost" size="icon-sm" aria-label="Remove signal" onClick={() => setSignals((list) => list.filter((x) => x.id !== s.id))}>
                    <X />
                  </Button>
                </div>
                <div className="grid grid-cols-[6rem_minmax(0,1fr)] gap-2">
                  <label className="space-y-1 text-xs text-muted-foreground">
                    Target
                    <Input type="number" inputMode="numeric" min={0} value={s.target} onChange={(e) => patch(s.id, { target: e.target.value })} className="h-10 rounded-xl bg-card text-foreground" />
                  </label>
                  <label className="space-y-1 text-xs text-muted-foreground">
                    Hashtag
                    <Input value={s.tag ? `#${s.tag}` : ""} onChange={(e) => patch(s.id, { tag: cleanTag(e.target.value) })} placeholder="#debt" className="h-10 rounded-xl bg-card font-mono text-foreground" />
                  </label>
                </div>
                <label className="block space-y-1 text-xs text-muted-foreground">
                  Keywords, comma separated. <span className="font-mono">word*</span> matches any ending, <span className="font-mono">a &amp; b</span> needs both.
                  <Textarea value={s.keywords} onChange={(e) => patch(s.id, { keywords: e.target.value })} rows={2} placeholder="design debt, inconsisten*, fixed & spacing" className="rounded-xl bg-card text-foreground" />
                </label>
              </div>
            ))}
            <Button type="button" variant="outline" className="rounded-full" onClick={() => setSignals((list) => [...list, blank()])}>
              <Plus /> Add signal
            </Button>
          </div>

          <DialogFooter className="gap-2 sm:justify-between">
            {goal ? (
              <Button type="button" variant="ghost" className="rounded-full text-destructive hover:text-destructive" onClick={remove}>
                <Trash2 /> Delete goal
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" className="rounded-full" disabled={!valid}>
              {goal ? "Save goal" : "Add goal"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
