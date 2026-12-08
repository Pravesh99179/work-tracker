import { useState } from "react"
import { Bell, BellOff, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { addDays, fmtDateTime, quarterEnd, quarterStart, toLocalInput } from "@/lib/dates"
import { addReminder, deleteReminder, restoreReminder, updateReminder, updateSettings, useData } from "@/lib/store"
import { cn } from "@/lib/utils"
import { useNow } from "@/hooks/use-now"

function preset(kind: "tomorrow" | "friday" | "quarter", qStartMonth: number) {
  const n = new Date()
  if (kind === "tomorrow") {
    const d = addDays(n, 1)
    d.setHours(9, 0, 0, 0)
    return d
  }
  if (kind === "friday") {
    const d = addDays(n, (5 - n.getDay() + 7) % 7 || 7)
    d.setHours(17, 0, 0, 0)
    return d
  }
  const end = quarterEnd(quarterStart(n, qStartMonth))
  const d = addDays(end, -3)
  d.setHours(10, 0, 0, 0)
  return d
}

export function RemindersView() {
  const data = useData()
  const now = useNow()
  const [text, setText] = useState("")
  const [due, setDue] = useState("")
  const [perm, setPerm] = useState(() => ("Notification" in window ? Notification.permission : "denied"))
  const list = Object.values(data.reminders).sort((a, b) => Number(a.done) - Number(b.done) || a.due.localeCompare(b.due))

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!text.trim() || !due) return
    addReminder({ text: text.trim(), due })
    toast.success("Reminder set", { description: fmtDateTime(due) })
    setText("")
    setDue("")
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <Card className="min-w-0 rounded-3xl shadow-sm">
        <CardHeader>
          <CardTitle>Reminders</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1">
          {list.map((r) => {
            const isDue = !r.done && new Date(r.due) <= now
            return (
              <div key={r.id} className={cn("group flex animate-rise items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-accent/40", isDue && "bg-destructive/5")}>
                <Checkbox checked={r.done} onCheckedChange={(c) => updateReminder(r.id, { done: !!c })} className="size-5 rounded-md" aria-label="Done" />
                <div className="min-w-0 flex-1">
                  <div className={cn("font-medium transition-colors", r.done && "text-muted-foreground line-through")}>{r.text}</div>
                  <div className={cn("text-xs text-muted-foreground", isDue && "font-medium text-destructive")}>{isDue ? "Due · " : ""}{fmtDateTime(r.due)}</div>
                </div>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Delete reminder"
                  className="md:opacity-0 md:group-hover:opacity-100"
                  onClick={() => {
                    const removed = deleteReminder(r.id)
                    if (removed) toast("Reminder deleted", { action: { label: "Undo", onClick: () => restoreReminder(removed) } })
                  }}
                >
                  <Trash2 />
                </Button>
              </div>
            )
          })}
          {!list.length && <p className="py-8 text-center text-muted-foreground">No reminders yet.</p>}
        </CardContent>
      </Card>

      <div className="space-y-5">
        <Card className="min-w-0 rounded-3xl shadow-sm">
          <CardHeader>
            <CardTitle>New reminder</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="rem-text">Remind me to</Label>
                <Input id="rem-text" value={text} onChange={(e) => setText(e.target.value)} placeholder="Send Q4 update to manager" className="h-11 text-base" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rem-due">When</Label>
                <Input id="rem-due" type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} className="h-11 text-base" />
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {([
                    ["tomorrow", "Tomorrow 9:00"],
                    ["friday", "Friday 17:00"],
                    ["quarter", "Before quarter end"],
                  ] as const).map(([k, l]) => (
                    <button
                      key={k}
                      type="button"
                      className="h-8 rounded-full bg-muted px-3 text-sm transition-colors hover:bg-accent"
                      onClick={() => {
                        setDue(toLocalInput(preset(k, data.settings.quarterStartMonth)))
                        if (k === "quarter" && !text) setText("Review quarter summary and share update")
                      }}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              </div>
              <Button type="submit" className="w-full rounded-full" size="lg" disabled={!text.trim() || !due}>
                Add reminder
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="min-w-0 rounded-3xl shadow-sm">
          <CardHeader>
            <CardTitle>Daily nudge</CardTitle>
            <p className="text-sm text-muted-foreground">On workdays with no notes, the app asks you to add them at this time.</p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3">
              <Input type="time" value={data.settings.nudgeAt} onChange={(e) => updateSettings({ nudgeAt: e.target.value })} className="h-11 w-36 text-base" aria-label="Nudge time" />
              <Button variant="ghost" onClick={() => updateSettings({ nudgeAt: data.settings.nudgeAt ? "" : "18:00" })}>
                {data.settings.nudgeAt ? "Turn off" : "Turn on"}
              </Button>
            </div>
            <Button
              variant="outline"
              className="w-full rounded-full"
              disabled={perm === "granted" || perm === "denied"}
              onClick={async () => {
                try {
                  setPerm(await Notification.requestPermission())
                } catch {
                  setPerm("denied")
                }
              }}
            >
              {perm === "granted" ? <Bell /> : <BellOff />}
              {perm === "granted" ? "Browser notifications are on" : perm === "denied" ? "Notifications blocked in browser settings" : "Turn on browser notifications"}
            </Button>
            <p className="text-xs text-muted-foreground">Notifications appear while the app is open in a tab.</p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
