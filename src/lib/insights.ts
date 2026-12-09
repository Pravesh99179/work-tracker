import { linksText } from "./links"
import { addDays, inRange, isWeekend, quarterEnd, today, ymd } from "./dates"
import type { AppData, ID, Note } from "./types"

export const sortNotes = (notes: Note[]) =>
  [...notes].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)

export function notesByDay(data: AppData) {
  const map = new Map<string, Note[]>()
  for (const n of Object.values(data.notes)) {
    const list = map.get(n.date) ?? []
    list.push(n)
    map.set(n.date, list)
  }
  return map
}

/** Weekdays in the last `lookback` days with no notes, newest first. Ignores days before the first note and days off. */
export function missedDays(data: AppData, lookback = 14): string[] {
  const days = new Set(Object.values(data.notes).map((n) => n.date))
  if (!days.size) return []
  const first = [...days].sort()[0]
  const off = new Set(data.settings.daysOff)
  const out: string[] = []
  for (let i = 1; i <= lookback; i++) {
    const d = addDays(new Date(), -i)
    const k = ymd(d)
    if (k < first) break
    if (isWeekend(d) || days.has(k) || off.has(k)) continue
    out.push(k)
  }
  return out
}

/** Consecutive workdays with notes, counting back from today (or yesterday if today is still empty). */
export function streak(data: AppData): number {
  const days = new Set(Object.values(data.notes).map((n) => n.date))
  const off = new Set(data.settings.daysOff)
  let n = 0
  for (let i = days.has(today()) ? 0 : 1; i < 500; i++) {
    const d = addDays(new Date(), -i)
    const k = ymd(d)
    if (days.has(k)) n++
    else if (isWeekend(d) || off.has(k)) continue
    else break
  }
  return n
}

export interface ProjectSummary {
  projectId: ID
  days: number
  minutes: number
  notes: Note[]
  pocs: Map<string, number>
}
export interface PocSummary {
  name: string
  days: number
  projects: Set<ID>
}

export function summarize(data: AppData, from: Date, to: Date = quarterEnd(from)) {
  const notes = sortNotes(Object.values(data.notes).filter((n) => inRange(n.date, from, to)))
  const projects = new Map<ID, ProjectSummary & { daySet: Set<string> }>()
  const pocs = new Map<string, PocSummary & { daySet: Set<string> }>()
  let minutes = 0
  let points = 0
  for (const n of notes) {
    minutes += n.minutes ?? 0
    points += n.points.length
    const p = projects.get(n.projectId) ?? { projectId: n.projectId, days: 0, minutes: 0, notes: [] as Note[], pocs: new Map<string, number>(), daySet: new Set<string>() }
    p.daySet.add(n.date)
    p.minutes += n.minutes ?? 0
    p.notes.push(n)
    for (const name of n.pocs) {
      p.pocs.set(name, (p.pocs.get(name) ?? 0) + 1)
      const key = name.toLowerCase()
      const s = pocs.get(key) ?? { name, days: 0, projects: new Set<ID>(), daySet: new Set<string>() }
      s.daySet.add(n.date)
      s.projects.add(n.projectId)
      pocs.set(key, s)
    }
    projects.set(n.projectId, p)
  }
  const projectList = [...projects.values()].map((p) => ({ ...p, days: p.daySet.size })).sort((a, b) => b.days - a.days || b.minutes - a.minutes)
  const pocList = [...pocs.values()].map((p) => ({ ...p, days: p.daySet.size })).sort((a, b) => b.days - a.days)
  return {
    notes,
    projects: projectList,
    pocs: pocList,
    minutes,
    points,
    activeDays: new Set(notes.map((n) => n.date)).size,
  }
}

/** Plain-text quarter summary for pasting into an appraisal doc or an email. */
export function summaryText(data: AppData, label: string, s: ReturnType<typeof summarize>) {
  const name = (id: ID) => data.projects[id]?.name ?? "Untitled project"
  let out = `Work summary, ${label}\n${s.projects.length} projects · ${s.activeDays} active days · ${s.pocs.length} POCs${s.minutes ? ` · ${Math.round(s.minutes / 6) / 10}h logged` : ""}\n\n`
  for (const p of s.projects) {
    out += `${name(p.projectId)} (${p.days} days${p.minutes ? `, ${Math.round(p.minutes / 6) / 10}h` : ""})\n`
    if (p.pocs.size) out += `  POCs: ${[...p.pocs.keys()].join(", ")}\n`
    for (const n of [...p.notes].reverse()) {
      for (const pt of n.points) out += `  - ${pt}\n`
      if (n.links?.length) out += `    Links: ${linksText(n.links)}\n`
    }
    out += "\n"
  }
  return out.trim()
}
