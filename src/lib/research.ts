import { fmtDay, parseDay } from "./dates"
import type { AppData, Call, Link, Person, Tone } from "./types"

/**
 * User research: people you talked to, their calls, and the feedback in them.
 * Free and on the device (no AI, no network).
 *
 * Feedback is derived from call points on every render, never stored as records: each point gets
 * a tone (pain / ask / love / note) and one or more features. The call keeps only the tones set
 * by hand, so editing the keyword rules re-sorts old calls too.
 */

export const TONES: Tone[] = ["pain", "ask", "love", "note"]
export const TONE_LABEL: Record<Tone, string> = { pain: "Pain point", ask: "Ask", love: "Love", note: "Note" }
export const TONE_PLURAL: Record<Tone, string> = { pain: "Pain points", ask: "Asks", love: "Love", note: "Notes" }

/** A leading mark sets the tone: "+ …" love, "- …" pain, "? …" ask, or "Pain: / Ask: / Idea: / Love: / Note: …". */
const MARK = /^\s*(?:([+\-–?])\s+|(pain|issue|problem|ask|request|idea|wish|love|like|liked|win|note|obs(?:ervation)?)\s*:\s*)/i
const MARK_TONE: Record<string, Tone> = { "+": "love", "-": "pain", "–": "pain", "?": "ask", pain: "pain", issue: "pain", problem: "pain", ask: "ask", request: "ask", idea: "ask", wish: "ask", love: "love", like: "love", liked: "love", win: "love", note: "note", obs: "note", observation: "note" }

const PAIN =
  /\b(?:frustrat\w*|annoy\w*|confus\w*|hates?|hated|struggl\w*|painful|pain ?points?|slow(?:er|ly|ness)?|lag(?:gy|s)?|crash\w*|bugs?|buggy|broken|breaks|stuck|hard to|difficult|tedious|clunky|cumbersome|unclear|complain\w*|takes? (?:too|so|way too) long|too (?:many|much|long|slow|expensive|complicated)|expensive|overwhelm\w*|(?:can'?t|cannot|couldn'?t|doesn'?t|don'?t|didn'?t|isn'?t|won'?t|never) (?:work|find|figure|understand|see|trust|like|use|get|know)|not (?:intuitive|clear|working|happy|easy|obvious|sure|useful)|waste[sd]?|churn\w*|cancel\w*|drop(?:ped)? off|gave up|give up|worr\w*|manual(?:ly)?|workaround\w*|(?:whole|entire|all) (?:day|evening|night|weekend|morning|afternoon)|takes? (?:\w+ ){0,3}(?:hours|forever|ages|days))\b/i
const ASK =
  /\b(?:wish(?:es|ed)?|would (?:love|like|want|prefer|be (?:nice|great|good|cool|helpful))|it'?d be (?:nice|great|good|cool|helpful)|wants? (?:a|an|to|the|it|more|some|them)|needs? (?:a|an|the|some|more|way|to be able)|asked (?:for|if|about)|requests?|requested|suggest\w*|ideas?|could (?:you|we|it|there)|should (?:be|have|let|allow|support|show)|if only|hop(?:e|es|ing) (?:for|to|that|you)|add(?:ing)? (?:a|an|support)|missing feature|feature request)\b/i
const LOVE =
  /\b(?:lov(?:e|es|ed|ing)|likes?|liked|great|awesome|amazing|easy|easier|helpful|useful|saves?|saved|fast(?:er)?|quick(?:er|ly)|quick to|smooth|nice|happy|delight\w*|impress\w*|favou?rite|game.?changer|perfect|works well|enjoy\w*|best|intuitive|simple|wow)\b/i

/** Point key: lower-case text without the leading mark, so the hand-set tone survives a mark change. */
export const pointKey = (point: string) => point.replace(MARK, "").trim().toLowerCase()

/** Tone from the text alone: mark, then pain, then ask, then love; otherwise a plain note. */
export function guessTone(point: string): Tone {
  const m = point.match(MARK)
  if (m) return MARK_TONE[(m[1] ?? m[2]).toLowerCase()] ?? "note"
  if (PAIN.test(point)) return "pain"
  if (ASK.test(point)) return "ask"
  if (LOVE.test(point)) return "love"
  if (/\?["”]?\s*$/.test(point) && !/^["“]/.test(point.trim())) return "ask"
  return "note"
}
export const pointTone = (call: Call, point: string): Tone => call.tones?.[pointKey(point)] ?? guessTone(point)

/* ---------- features ---------- */

const HASHTAG = /(^|\s)#([a-z0-9][\w-]*)/gi

/** "Smart culling" / "#smart-culling" -> "smart-culling". */
export const featureKey = (name: string) =>
  name.trim().toLowerCase().replace(/^#+/, "").replace(/[\s_]+/g, "-").replace(/[^a-z0-9-]/g, "").replace(/-+/g, "-").replace(/^-|-$/g, "")
const tagName = (tag: string) => tag.replace(/[-_]+/g, " ")

/** Point text for display: no leading mark, trailing #tags removed, inline #tags as plain words. */
export function pointText(point: string) {
  return point
    .replace(MARK, "")
    .replace(/(?:\s+#[a-z0-9][\w-]*)+\s*$/i, "")
    .replace(HASHTAG, (_m, pre: string, tag: string) => `${pre}${tagName(tag)}`)
    .trim()
}
export const isQuote = (point: string) => /^["“”'‘]/.test(pointText(point))

export interface FeatureRef {
  key: string
  name: string
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
/**
 * Whole-word matchers for known feature names, cached per names map. "export" also matches "exports" / "exporting";
 * a multi-word name also matches its last word when that is 5+ letters ("Smart culling" <- "culling").
 */
const mentionCache = new WeakMap<Map<string, string>, [string, RegExp][]>()
function mentioned(point: string, names: Map<string, string>) {
  let list = mentionCache.get(names)
  if (!list) {
    list = [...names.entries()]
      .filter(([k]) => k.length >= 3)
      .map(([k, n]) => {
        const parts = k.split("-")
        const last = parts.length > 1 && parts.at(-1)!.length >= 5 ? `|\\b${escape(parts.at(-1)!)}\\w*\\b` : ""
        return [n, new RegExp(`\\b${parts.map(escape).join("[\\s-]+")}\\w*\\b${last}`, "i")] as [string, RegExp]
      })
    mentionCache.set(names, list)
  }
  const text = pointText(point)
  return list.filter(([, re]) => re.test(text)).map(([n]) => n)
}

/** Features a point is filed under: its own #tags, else known features it names, else the call's features. */
export function pointFeatures(call: Pick<Call, "features">, point: string, names: Map<string, string>): FeatureRef[] {
  const tags = [...point.matchAll(HASHTAG)].map((m) => m[2])
  const named = tags.length ? [] : mentioned(point, names)
  const list = tags.length ? tags : named.length ? named : call.features
  const seen = new Set<string>()
  const out: FeatureRef[] = []
  for (const f of list) {
    const key = featureKey(f)
    if (!key || seen.has(key)) continue
    seen.add(key)
    out.push({ key, name: names.get(key) ?? tagName(f) })
  }
  return out
}

/** Display name per feature key: the first name typed on a call wins over a #tag spelling. */
export function featureNames(data: AppData) {
  const names = new Map<string, string>()
  const calls = Object.values(data.calls).sort((a, b) => a.createdAt - b.createdAt)
  for (const c of calls) for (const f of c.features) if (!names.has(featureKey(f))) names.set(featureKey(f), f.trim())
  for (const c of calls) for (const p of c.points) for (const m of p.matchAll(HASHTAG)) if (!names.has(featureKey(m[2]))) names.set(featureKey(m[2]), tagName(m[2]))
  return names
}

/** A call's links; older calls kept a single recording link in `link`. */
export const callLinks = (c: Call): Link[] => c.links ?? (c.link ? [{ url: c.link, label: "Recording" }] : [])

/* ---------- free-form notes -> points ---------- */

const ABBREV = /\b(?:e\.g|i\.e|etc|vs|approx|mr|mrs|ms|dr|inc|ltd|no)\.$|\b[a-z]\.$/i
/** "She said that …", "They mentioned …": reporting words that add nothing to the point. */
const FILLER = /^(?:(?:she|he|they|the (?:user|customer|client)|[A-Z][a-z]+)\s+(?:also\s+)?(?:said|says|mentioned|mentions|noted|notes|told (?:me|us)|added|explained|shared)(?:\s+that)?\s*[:,]?\s+)(?=\S)/

/** Split a line into sentences at . ! ? followed by a space, never inside quotes or after "e.g.". */
function sentences(line: string): string[] {
  const out: string[] = []
  let start = 0
  let quote: string | null = null
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (quote) {
      if (ch === quote || (quote === "“" && ch === "”")) quote = null
      continue
    }
    if (ch === '"' || ch === "“") quote = ch
    else if (/[.!?]/.test(ch) && (i === line.length - 1 || /\s/.test(line[i + 1]))) {
      const piece = line.slice(start, i + 1)
      if (ch === "." && ABBREV.test(piece)) continue
      out.push(piece)
      start = i + 1
    }
  }
  out.push(line.slice(start))
  return out.map((p) => p.trim()).filter(Boolean)
}

const words = (s: string) => s.split(/\s+/).filter(Boolean).length
/** "Loves the export but culling is slow" -> two points, when both halves can stand alone. Semicolons always split. */
function splitContrast(s: string): string[] {
  const parts = s.split(/\s*;\s*/).filter(Boolean)
  return parts.flatMap((p) => {
    if (/^["“]/.test(p)) return [p]
    const m = p.match(/^(.*?\S)\s*,?\s+(?:but|although|though|however,?)\s+(.+)$/i)
    return m && words(m[1]) >= 3 && words(m[2]) >= 3 ? [m[1], m[2]] : [p]
  })
}

const tidy = (s: string) => {
  const t = s.replace(FILLER, "").replace(/\.$/, "").trim()
  return t.charAt(0).toUpperCase() + t.slice(1)
}

/**
 * Turn notes written in your own words into points: one per line, and each line split into
 * sentences (quotes stay whole, "X but Y" becomes two). Bullets ("•", "*", "1.") are dropped;
 * tone marks ("- ", "+ ", "? ", "Pain:") are kept. Hashtags at the end of a line apply to every
 * sentence of that line.
 */
export function splitNotes(text: string): string[] {
  const out: string[] = []
  for (const raw of text.split(/\r?\n/)) {
    let line = raw.replace(/^\s*(?:[*•·▪◦]|\d+[.)])\s+/, "").trim()
    if (!line) continue
    const trailing = line.match(/(?:\s+#[a-z0-9][\w-]*)+\s*$/i)?.[0] ?? ""
    if (trailing) line = line.slice(0, -trailing.length).trim()
    const mark = line.match(MARK)?.[0] ?? ""
    const body = line.slice(mark.length)
    const pieces = sentences(body).flatMap(splitContrast).map(tidy).filter((p) => p.replace(/[^\p{L}\p{N}]/gu, "").length > 1)
    for (const p of pieces) out.push(`${mark}${p}${trailing}`)
  }
  return out
}

/* ---------- feedback ---------- */

export interface FeedbackItem {
  call: Call
  person?: Person
  point: string
  key: string
  text: string
  tone: Tone
  byHand: boolean
  quote: boolean
  features: FeatureRef[]
}

/** Every call point as a feedback item, newest call first. */
export function feedbackItems(data: AppData): FeedbackItem[] {
  const names = featureNames(data)
  const calls = Object.values(data.calls).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
  return calls.flatMap((call) =>
    call.points.map((point) => {
      const key = pointKey(point)
      return { call, person: data.people[call.personId], point, key, text: pointText(point), tone: pointTone(call, point), byHand: !!call.tones?.[key], quote: isQuote(point), features: pointFeatures(call, point, names) }
    }),
  )
}

export const toneCounts = (items: FeedbackItem[]) => {
  const c: Record<Tone, number> = { pain: 0, ask: 0, love: 0, note: 0 }
  for (const i of items) c[i.tone]++
  return c
}

export interface FeatureGroup {
  key: string
  name: string
  items: FeedbackItem[]
  tones: Record<Tone, number>
  people: number
  personas: string[]
  last: string
}

/** Feedback grouped by feature, most mentioned first. A point with no feature goes to the "" group. */
export function featureGroups(items: FeedbackItem[]): FeatureGroup[] {
  const map = new Map<string, FeedbackItem[]>()
  for (const i of items) for (const f of i.features.length ? i.features : [{ key: "", name: "" }]) map.set(f.key, [...(map.get(f.key) ?? []), i])
  return [...map.entries()]
    .map(([key, list]) => ({
      key,
      name: key ? (list[0].features.find((f) => f.key === key)?.name ?? key) : "No feature",
      items: list,
      tones: toneCounts(list),
      people: new Set(list.map((i) => i.call.personId)).size,
      personas: [...new Set(list.map((i) => i.person?.persona).filter((p): p is string => !!p))],
      last: list.reduce((m, i) => (i.call.date > m ? i.call.date : m), ""),
    }))
    .sort((a, b) => (!a.key ? 1 : !b.key ? -1 : b.items.length - a.items.length || b.last.localeCompare(a.last)))
}

/** All known feature names, most used first (for suggestions). */
export function knownFeatures(data: AppData) {
  const count = new Map<string, number>()
  for (const c of Object.values(data.calls)) for (const f of c.features) count.set(featureKey(f), (count.get(featureKey(f)) ?? 0) + 1)
  const names = featureNames(data)
  return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => names.get(k) ?? k)
}

/** Personas in use, most people first. */
export function knownPersonas(data: AppData) {
  const count = new Map<string, number>()
  for (const p of Object.values(data.people)) if (p.persona.trim()) count.set(p.persona.trim(), (count.get(p.persona.trim()) ?? 0) + 1)
  return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([p]) => p)
}

export interface PersonStats {
  person: Person
  calls: Call[]
  last: string
  tones: Record<Tone, number>
  features: string[]
}

/** Per person: their calls (newest first), last call day, tone counts and most mentioned features. */
export function personStats(data: AppData, items: FeedbackItem[]): PersonStats[] {
  const byPerson = new Map<string, FeedbackItem[]>()
  for (const i of items) byPerson.set(i.call.personId, [...(byPerson.get(i.call.personId) ?? []), i])
  return Object.values(data.people)
    .map((person) => {
      const calls = Object.values(data.calls).filter((c) => c.personId === person.id).sort((a, b) => b.date.localeCompare(a.date))
      const mine = byPerson.get(person.id) ?? []
      const fc = new Map<string, number>()
      for (const i of mine) for (const f of i.features) fc.set(f.name, (fc.get(f.name) ?? 0) + 1)
      return { person, calls, last: calls[0]?.date ?? "", tones: toneCounts(mine), features: [...fc.entries()].sort((a, b) => b[1] - a[1]).map(([n]) => n) }
    })
    .sort((a, b) => b.last.localeCompare(a.last) || a.person.name.localeCompare(b.person.name))
}

/** Case-insensitive search across person, persona, company, call title, features and the point. */
export function matches(i: FeedbackItem, q: string) {
  if (!q) return true
  const hay = [i.person?.name, i.person?.persona, i.person?.company, i.call.title, i.point, ...i.features.map((f) => f.name)].join(" ").toLowerCase()
  return q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w))
}

const who = (i: FeedbackItem) => {
  const p = i.person
  if (!p) return "Unknown"
  const extra = [p.persona, p.company].filter(Boolean).join(", ")
  return extra ? `${p.name} (${extra})` : p.name
}
const span = (items: FeedbackItem[]) => {
  const days = items.map((i) => i.call.date).sort()
  if (!days.length) return ""
  const y = (d: string) => parseDay(d).getFullYear()
  return days[0] === days.at(-1) ? `${fmtDay(days[0])} ${y(days[0])}` : `${fmtDay(days[0])} ${y(days[0])} – ${fmtDay(days.at(-1)!)} ${y(days.at(-1)!)}`
}

/** Plain text for a PRD, a Slack thread or a review: every piece of feedback on a feature, by type. */
export function featureReportText(g: FeatureGroup) {
  const lines = [`${g.name}: ${g.items.length} piece${g.items.length === 1 ? "" : "s"} of feedback from ${g.people} ${g.people === 1 ? "person" : "people"}${g.personas.length ? ` (${g.personas.join(", ")})` : ""}, ${span(g.items)}`]
  for (const t of TONES) {
    const list = g.items.filter((i) => i.tone === t)
    if (!list.length) continue
    lines.push("", `${TONE_PLURAL[t]} (${list.length})`)
    for (const i of list) lines.push(`- ${fmtDay(i.call.date)} · ${who(i)}: ${i.text}`)
  }
  return lines.join("\n")
}
