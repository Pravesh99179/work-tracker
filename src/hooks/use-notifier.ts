import { useEffect } from "react"
import { toast } from "sonner"
import { today } from "@/lib/dates"
import { getState, updateReminder } from "@/lib/store"

const NUDGE_KEY = "work-tracker:last-nudge"

function notify(title: string, body: string) {
  try {
    if ("Notification" in window && Notification.permission === "granted") new Notification(title, { body, tag: title })
  } catch {
    /* some browsers throw outside a service worker; the toast still shows */
  }
}

/**
 * While the app is open, checks every 30 s for:
 * 1. reminders that just became due  -> toast + browser notification (once each)
 * 2. the daily nudge time with no notes for today -> "Add today's notes"
 */
export function useNotifier(openComposer: (day?: string) => void) {
  useEffect(() => {
    const check = () => {
      const s = getState()
      const now = new Date()
      for (const r of Object.values(s.reminders)) {
        if (!r.done && !r.notified && new Date(r.due) <= now) {
          updateReminder(r.id, { notified: true })
          notify("Reminder", r.text)
          toast(r.text, { description: "Reminder due", action: { label: "Done", onClick: () => updateReminder(r.id, { done: true }) }, duration: 15000 })
        }
      }
      const at = s.settings.nudgeAt
      if (at) {
        const [h, m] = at.split(":").map(Number)
        const t = today()
        const hasToday = Object.values(s.notes).some((n) => n.date === t)
        const day = now.getDay()
        let last = ""
        try {
          last = localStorage.getItem(NUDGE_KEY) ?? ""
        } catch {
          /* ignore */
        }
        if (day !== 0 && day !== 6 && !hasToday && last !== t && now.getHours() * 60 + now.getMinutes() >= h * 60 + m) {
          try {
            localStorage.setItem(NUDGE_KEY, t)
          } catch {
            /* ignore */
          }
          notify("What did you work on today?", "Add a few pointers before you log off.")
          toast("What did you work on today?", { description: "Add a few pointers before you log off.", action: { label: "Add notes", onClick: () => openComposer(t) }, duration: 20000 })
        }
      }
    }
    check()
    const id = setInterval(check, 30000)
    return () => clearInterval(id)
  }, [openComposer])
}
