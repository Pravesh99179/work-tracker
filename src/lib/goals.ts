import { linksText } from "./links"
import { isAction, actionKey, stripMarker } from "./actions"
import { addDays, fmtDay, MONTHS, parseDay, quarterEnd, quarterLabel, quarterStart, shiftQuarter, today, ymd } from "./dates"
import type { AppData, Goal, ID, Note, Signal } from "./types"

/**
 * Goals and the evidence for them, found for free on the device (no AI, no network).
 *
 * Like action items, links between note points and goal signals are derived every time, never
 * stored as records: a point counts toward a signal when it carries the signal's #tag, matches
 * one of its keywords, or was linked by hand. The note keeps only two small lists of
 * "signalId:pointKey" entries (linked / unlinked by hand), so old notes are linked too.
 *
 * A point that is still an open action item ("Need to interview 3 users") is not evidence yet;
 * it counts once it is ticked off.
 */

/* ---------- starting framework (PD2, from the user's career expectations sheet) ---------- */

type SeedSignal = [slug: string, name: string, target: number, keywords: string]
const SEED: [slug: string, title: string, description: string, signals: SeedSignal[]][] = [
  ["product", "Product thinking & outcomes", "Owns a feature from problem framing through release, uses customer evidence and data to challenge or refine the brief, and is accountable for the impact of what ships.", [
    ["brief", "Brief challenged or refined with evidence", 3, "challenged & brief, refined & brief, reframed, problem framing, framed the problem, pushed back, brief & data, brief & evidence, recommended we, proposed instead"],
    ["outcome", "Feature taken to a measured outcome", 1, "success metric*, outcome metric*, north star, measured impact, impact read, kpi*, metrics after launch, adoption rate"],
  ]],
  ["customer", "Customer, market & domain understanding", "Builds an evidence-backed understanding of users, workflows, support themes and competitors, and brings actionable insights into roadmap and prioritisation.", [
    ["customer", "Direct customer contact", 6, "customer call*, user call*, user interview*, customer interview*, interviewed, usability test*, user testing, support ticket*, support review, sales call*, customer feedback, user feedback, survey response*, spoke with & customer*, talked to & customer*"],
    ["insight", "Insight brought into roadmap or prioritisation", 3, "insight*, findings, synthes*, affinity map*, research readout, competitor*, competitive analysis"],
  ]],
  ["craft", "Design craft, interaction & systems", "Delivers complete, high-quality flows including edge cases, empty, error and loading states, accessibility and responsive behaviour, and contributes reusable solutions.", [
    ["craft", "Complete flow shipped (all states covered)", 2, "edge case*, empty state*, error state*, loading state*, accessib*, a11y, responsive, screen reader*, keyboard nav*, contrast"],
    ["pattern", "Reusable pattern contributed", 2, "design system, reusable, pattern library, component library, new component*, ds component*, contributed & pattern*, design token*"],
  ]],
  ["ai", "AI fluency & workflow leverage", "Uses AI deliberately across research, exploration, prototyping and documentation, checks its output, can explain the measurable gain, and shares workflows with the POD.", [
    ["ai", "AI workflow used, with the gain noted", 4, "claude, chatgpt, gpt*, cursor, figma make, lovable, v0, copilot, midjourney, llm*, with ai, using ai, ai-assisted, ai prototype*, prompt*"],
    ["aishare", "AI workflow shared with the POD", 1, "shared & prompt*, shared & ai, ai & demo*, ai & session, ai & walkthrough, ai & playbook, ai & guide"],
  ]],
  ["debt", "Design debt, quality & continuous improvement", "Audits their area, fixes small-to-medium design debt without waiting for a ticket, works with Engineering to land and verify fixes, and looks for root causes.", [
    ["debt", "Design debt fixed and verified in the build", 8, "design debt, debt, inconsisten*, misalign*, polish*, ui fix*, visual bug*, ux bug*, qa fix*, cleaned up, cleanup"],
    ["audit", "Area audit or root-cause write-up", 1, "audit*, root cause*, heuristic review, ux review of, debt backlog"],
  ]],
  ["execution", "End-to-end execution & shared ownership", "Drives work across discovery, design, build and post-release validation, aligns early with PM and Engineering, reviews the actual build and closes gaps.", [
    ["buildreview", "Build reviewed before release, gaps closed", 4, "design qa, ux qa, build review, reviewed the build, implementation review, reviewed & build, staging, dev review, qa & build"],
    ["postrelease", "Post-release check done", 2, "post-release, post release, post-launch, post launch, after launch, after release, released & metrics, launch & data, release & feedback"],
  ]],
  ["autonomy", "Autonomy, judgement & initiative", "Moves important work forward in ambiguous situations, makes sound decisions with incomplete information, anticipates risks and finds valuable work beyond the brief.", [
    ["decision", "Decision made with the reasoning logged", 6, "decided, decision*, trade-off*, tradeoff*, went with, opted for, chose"],
    ["initiative", "Work started beyond the brief", 2, "proactive*, initiative, beyond scope, outside the brief, self-initiated, on my own, unblocked, took ownership, spotted"],
  ]],
  ["communication", "Communication, critique & influence", "Explains complex flows and trade-offs clearly, facilitates useful reviews, and gives specific, actionable critique.", [
    ["review", "Review or presentation run", 4, "design review, facilitated, ran & review, led & review, crit, critique session, walkthrough, walked through, presented, demo*"],
    ["critique", "Specific critique given", 6, "gave feedback, feedback to, feedback on, critique*, reviewed & design*, reviewed & mock*"],
  ]],
  ["collaboration", "Collaboration, mentoring & capability building", "A dependable partner to PM and Engineering who shares methods, supports peer reviews and helps less experienced designers.", [
    ["peer", "Helped or reviewed a peer designer", 6, "helped, mentor*, paired, pairing, peer review*, coached, onboarded, onboarding & designer*, 1:1, guided"],
    ["share", "Method or learning shared", 2, "knowledge shar*, brown bag, lunch and learn, shared & learning*, wrote & doc*, documented, write-up, guideline*, playbook"],
  ]],
  ["strategy", "Strategic direction & organisational impact", "Shapes priorities in their area, builds a clear case from customer and business evidence, and connects near-term work to longer-term direction.", [
    ["case", "Opportunity case written with evidence", 1, "opportunity, business case, proposal, pitched, strategy, vision"],
    ["influence", "Proposal that changed what the POD works on", 1, "roadmap, prioritised, prioritized, got buy-in, buy-in, approved & proposal, accepted & proposal"],
  ]],
]

/** The starting goals. Fixed ids, so two devices that both start with them sync as one set. */
export function seedGoals(): Record<ID, Goal> {
  const out: Record<ID, Goal> = {}
  SEED.forEach(([slug, title, description, signals], order) => {
    const id = `pd2-${slug}`
    out[id] = {
      id,
      title,
      description,
      order,
      signals: signals.map(([s, name, target, kw]) => ({ id: `${id}-${s}`, name, target, tag: s, keywords: kw.split(",").map((k) => k.trim()) })),
      ratings: {},
      createdAt: 1,
      updatedAt: 1,
    }
  })
  return out
}

export const sortGoals = (goals: Record<ID, Goal>) => Object.values(goals).sort((a, b) => a.order - b.order || a.createdAt - b.createdAt)

/* ---------- matching ---------- */

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/** "word*" matches any ending; otherwise whole words. Not letters or digits on either side. */
function phrase(raw: string): RegExp | null {
  const p = raw.trim().toLowerCase()
  if (!p) return null
  const prefix = p.endsWith("*")
  const body = escape(prefix ? p.slice(0, -1).trim() : p).replace(/\s+/g, "\\s+")
  if (!body) return null
  return new RegExp(`(?:^|[^a-z0-9])${body}${prefix ? "" : "(?![a-z0-9])"}`)
}

interface Matcher {
  signal: Signal
  goal: Goal
  tag: RegExp | null
  keywords: RegExp[][]
}

const cache = new WeakMap<Record<ID, Goal>, Matcher[]>()
function matchers(goals: Record<ID, Goal>): Matcher[] {
  let m = cache.get(goals)
  if (m) return m
  m = sortGoals(goals).flatMap((goal) =>
    goal.signals.map((signal) => ({
      signal,
      goal,
      tag: signal.tag.trim() ? new RegExp(`(?:^|\\s)#${escape(signal.tag.trim().toLowerCase())}(?![\\w-])`) : null,
      keywords: signal.keywords.map((k) => k.split("&").map(phrase).filter((r): r is RegExp => !!r)).filter((parts) => parts.length > 0),
    })),
  )
  cache.set(goals, m)
  return m
}

/** Keyword matches per point are capped, so a long point does not light up half the framework. */
const MAX_AUTO = 2

export type LinkSource = "hand" | "tag" | "auto"
export interface PointLink {
  signal: Signal
  goal: Goal
  source: LinkSource
}

export const linkKey = (signalId: ID, point: string) => `${signalId}:${actionKey(point)}`

/** The signals a point counts toward: unlinked by hand always wins; then by hand, #tag, keywords. */
export function pointLinks(goals: Record<ID, Goal>, note: Note, point: string): PointLink[] {
  const text = stripMarker(point).toLowerCase()
  if (!text) return []
  const hidden = new Set(note.goalsHidden)
  const added = new Set(note.goalsAdded)
  const out: PointLink[] = []
  let auto = 0
  for (const m of matchers(goals)) {
    const key = linkKey(m.signal.id, point)
    if (hidden.has(key)) continue
    if (added.has(key)) out.push({ signal: m.signal, goal: m.goal, source: "hand" })
    else if (m.tag?.test(text)) out.push({ signal: m.signal, goal: m.goal, source: "tag" })
    else if (auto < MAX_AUTO && m.keywords.some((parts) => parts.every((r) => r.test(text)))) {
      auto++
      out.push({ signal: m.signal, goal: m.goal, source: "auto" })
    }
  }
  return out
}

/** Is the point evidence yet? An open action item is a plan, not evidence. */
export function isPending(note: Note, point: string, autoActions: boolean) {
  return isAction(note, point, autoActions) && !note.actionsDone?.includes(actionKey(point))
}

/** Drop goal links for points that no longer exist, so the lists stay small. */
export function pruneGoalState(note: Note): Note {
  const keys = new Set(note.points.map(actionKey))
  const next: Note = { ...note }
  for (const field of ["goalsAdded", "goalsHidden"] as const) {
    const list = note[field]?.filter((k) => keys.has(k.slice(k.indexOf(":") + 1)))
    if (list?.length) next[field] = list
    else delete next[field]
  }
  return next
}

/* ---------- the quarter ---------- */

/** The quarter the goals are measured for: the saved one if it hasn't ended, else the current one (or the next, in a quarter's last month). */
export function goalQuarter(data: AppData, now = new Date()): Date {
  const sm = data.settings.quarterStartMonth
  const current = quarterStart(now, sm)
  const saved = data.settings.goalQuarter ? quarterStart(parseDay(data.settings.goalQuarter), sm) : null
  if (saved && saved >= current) return saved
  const daysLeft = (quarterEnd(current).getTime() - now.getTime()) / 86_400_000
  return daysLeft <= 31 ? shiftQuarter(current, 1) : current
}

export const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
export const monthName = (key: string) => {
  const [y, m] = key.split("-").map(Number)
  return `${MONTHS[m - 1]} ${y}`
}
export const quarterMonths = (q: Date) => [0, 1, 2].map((i) => monthKey(new Date(q.getFullYear(), q.getMonth() + i, 1)))

export const RATINGS = ["Not yet", "Emerging", "Consistent", "Beyond"] as const

export interface Evidence {
  note: Note
  point: string
  source: LinkSource
  /** Written before the quarter started (only with backfill on). */
  early: boolean
}
export interface SignalProgress {
  signal: Signal
  evidence: Evidence[]
  count: number
}
export type Pace = "done" | "on" | "behind" | "upcoming"
export interface GoalProgress {
  goal: Goal
  signals: SignalProgress[]
  count: number
  /** 0–1: evidence toward targets, each signal capped at its target. */
  pct: number
  pace: Pace
  lastDate: string | null
  /** In the quarter, and 3+ weeks without evidence. */
  stale: boolean
}

const STALE_DAYS = 21

export function goalProgress(data: AppData, q: Date, now = new Date()) {
  const from = ymd(q)
  const to = ymd(quarterEnd(q))
  const backfill = data.settings.goalBackfill
  const auto = data.settings.autoActions
  const t = ymd(now)
  const inQuarter = t >= from && t < to
  const elapsed = Math.min(1, Math.max(0, (now.getTime() - q.getTime()) / (quarterEnd(q).getTime() - q.getTime())))

  const bySignal = new Map<ID, Evidence[]>()
  const notes = Object.values(data.notes)
    .filter((n) => n.date < to && n.date <= t && (backfill || n.date >= from))
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt)
  const weekCount = Math.ceil((quarterEnd(q).getTime() - q.getTime()) / (7 * 86_400_000))
  const weeks = Array.from({ length: weekCount }, (_, i) => ({ start: ymd(addDays(q, i * 7)), count: 0 }))
  let early = 0
  let total = 0
  for (const note of notes) {
    const seen = new Set<string>()
    for (const point of note.points) {
      const key = actionKey(point)
      if (seen.has(key) || isPending(note, point, auto)) continue
      seen.add(key)
      const links = pointLinks(data.goals, note, point)
      if (!links.length) continue
      total++
      const isEarly = note.date < from
      if (isEarly) early++
      else weeks[Math.min(weekCount - 1, Math.floor(Math.round((parseDay(note.date).getTime() - q.getTime()) / 86_400_000) / 7))].count++
      for (const l of links) bySignal.set(l.signal.id, [...(bySignal.get(l.signal.id) ?? []), { note, point: stripMarker(point), source: l.source, early: isEarly }])
    }
  }

  const goals: GoalProgress[] = sortGoals(data.goals).map((goal) => {
    const signals = goal.signals.map((signal) => {
      const evidence = bySignal.get(signal.id) ?? []
      return { signal, evidence, count: evidence.length }
    })
    const target = signals.reduce((a, s) => a + Math.max(0, s.signal.target), 0)
    const got = signals.reduce((a, s) => a + Math.min(s.count, Math.max(0, s.signal.target)), 0)
    const pct = target ? got / target : 0
    const dates = signals.flatMap((s) => s.evidence.map((e) => e.note.date)).sort()
    const lastDate = dates.at(-1) ?? null
    const since = lastDate && lastDate > from ? lastDate : from
    const stale = inQuarter && (now.getTime() - parseDay(since).getTime()) / 86_400_000 > STALE_DAYS
    const pace: Pace = target && pct >= 1 ? "done" : elapsed === 0 ? "upcoming" : pct >= elapsed * 0.9 ? "on" : "behind"
    return { goal, signals, count: signals.reduce((a, s) => a + s.count, 0), pct, pace, lastDate, stale }
  })

  const target = goals.reduce((a, g) => a + g.signals.reduce((b, s) => b + Math.max(0, s.signal.target), 0), 0)
  const got = goals.reduce((a, g) => a + g.signals.reduce((b, s) => b + Math.min(s.count, Math.max(0, s.signal.target)), 0), 0)
  const signalsMet = goals.reduce((a, g) => a + g.signals.filter((s) => s.signal.target > 0 && s.count >= s.signal.target).length, 0)
  const signalCount = goals.reduce((a, g) => a + g.signals.filter((s) => s.signal.target > 0).length, 0)
  const currentWeek = inQuarter ? Math.floor((now.getTime() - q.getTime()) / (7 * 86_400_000)) : -1

  return { goals, weeks, currentWeek, early, total, pct: target ? got / target : 0, signalsMet, signalCount, elapsed, inQuarter }
}
export type GoalReport = ReturnType<typeof goalProgress>

/** The month the user should rate now (last 10 days of a month, or the first 5 of the next), if it is in the goal quarter and some goal is unrated. */
export function monthToRate(data: AppData, now = new Date()): string | null {
  const d = now.getDate()
  const key = d >= 22 ? monthKey(now) : d <= 5 ? monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1)) : null
  if (!key) return null
  const goals = Object.values(data.goals)
  if (!goals.length || !quarterMonths(goalQuarter(data, now)).includes(key)) return null
  return goals.some((g) => !g.ratings[key]) ? key : null
}

export const PACE_LABEL: Record<Pace, string> = { done: "Target met", on: "On pace", behind: "Behind", upcoming: "Not started" }

/** Plain-text progress report for an appraisal doc: each goal, its targets, self-ratings and the evidence. */
export function goalReportText(data: AppData, q: Date, r: GoalReport) {
  const sm = data.settings.quarterStartMonth
  const name = (id: ID) => data.projects[id]?.name ?? "Untitled project"
  const pc = (x: number) => `${Math.round(x * 100)}%`
  const strong = r.goals.filter((g) => g.pace === "done" || g.pct >= 0.75).map((g) => g.goal.title)
  const behind = r.goals.filter((g) => g.pace === "behind").map((g) => g.goal.title)
  let out = `Goal progress, ${quarterLabel(q, sm, true)}\n${pc(r.pct)} of targets · ${r.signalsMet} of ${r.signalCount} signals met · ${r.total} pieces of evidence${r.early ? ` (${r.early} from before the quarter)` : ""}\n`
  if (strong.length) out += `Strongest: ${strong.join(", ")}\n`
  if (behind.length) out += `Behind: ${behind.join(", ")}\n`
  for (const g of r.goals) {
    const ratings = quarterMonths(q)
      .filter((m) => g.goal.ratings[m])
      .map((m) => `${MONTHS[Number(m.slice(5)) - 1]} ${RATINGS[g.goal.ratings[m] - 1]}`)
    out += `\n${g.goal.title}: ${pc(g.pct)} (${PACE_LABEL[g.pace]})${ratings.length ? ` · Self-rating ${ratings.join(" → ")}` : ""}\n`
    for (const s of g.signals) {
      out += `  ${s.signal.name}: ${s.count}/${s.signal.target}\n`
      for (const e of s.evidence) out += `    - ${fmtDay(e.note.date)} · ${name(e.note.projectId)}: ${e.point}${e.note.links?.length ? ` (${linksText(e.note.links)})` : ""}\n`
    }
  }
  return out.trim()
}

export const daysAgo = (day: string) => Math.round((parseDay(today()).getTime() - parseDay(day).getTime()) / 86_400_000)
