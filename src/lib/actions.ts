import type { Note } from "./types"

/**
 * Action items, found for free on the device (no AI, no network).
 *
 * They are derived from note points every time, never stored as their own records: a point
 * is an action item when it is marked by hand or looks like a follow-up. The note only keeps
 * small lists of point keys (done / added by hand / hidden), so old notes get action items
 * too and everything syncs with the note.
 */

/** Hand marks at the start of a point: "[ ] …", "TODO …", "To do: …", "Action: …", "AI: …", "Follow-up: …". */
const MARKER = /^\s*(?:\[\s?\]|to-?do\b\s*[:\-–]?|(?:to do|action items?|action|ai|follow[- ]?up)\s*[:\-–])\s*/i

/** Phrases that usually mean something is still open. */
const OPEN_PHRASES =
  /\b(?:needs? to|have to|has to|must|will|going to|plan(?:ning)? to|yet to|to be (?:done|shared|sent|reviewed|fixed|discussed|decided)|follow[- ]?ups?|pending|waiting (?:on|for)|awaiting|blocked (?:on|by)|next steps?|to-?do|action items?|tbd|remind)\b|\b\w+['’]ll\b/i

/** Deadline hints: "by Friday", "before EOD", "due 12th", "tomorrow", "by next week". */
const DEADLINE = /\b(?:by|before|due|until|till)\s+(?:mon|tue|wed|thu|fri|sat|sun|tomorrow|tmrw|today|tonight|eod|eow|eom|next|end|the end|\d)|\b(?:tomorrow|tmrw|eod|eow)\b/i

const words = (list: string) => new Set(list.split(" "))

/** A point that starts with one of these (an instruction to yourself) is a task. Past tense ("Sent", "Fixed") never matches. */
const TASK_VERBS = words(
  "send ask share fix prepare prep confirm book create finish complete submit reply respond discuss raise write deploy connect " +
    "remind get collect circulate align add remove follow chase escalate arrange organise organize finalise finalize investigate " +
    "explore figure inform notify invite pay renew approve sign schedule ping check setup",
)
/** Words that are often nouns ("Release went out", "Update on X"): a task only when an object follows ("Release the build"). */
const NOUNISH_VERBS = words("release test plan document order file call email mail update review merge push close start move draft request sync look try publish")
const OBJECT_START = /^(?:the|a|an|my|our|your|his|her|their|them|him|it|this|that|these|those|to|up|back|out|over)$/i

export const stripMarker = (point: string) => point.replace(MARKER, "").trim()

/** Stable key for a point's action state: lower-case text without the hand mark. */
export const actionKey = (point: string) => stripMarker(point).toLowerCase().replace(/\s+/g, " ")

export const hasMarker = (point: string) => MARKER.test(point)

/** The free detector: phrases, deadlines, or an instruction-style first word. */
export function looksLikeTask(text: string): boolean {
  if (OPEN_PHRASES.test(text) || DEADLINE.test(text)) return true
  const [first = "", second = ""] = text.trim().toLowerCase().split(/[\s,:;.!?]+/)
  if (TASK_VERBS.has(first) || /^set\s+up\b/i.test(text.trim())) return true
  return NOUNISH_VERBS.has(first) && OBJECT_START.test(second)
}

export interface ActionRow {
  key: string
  text: string
  done: boolean
  note: Note
}

/** Is this point an action item? Hidden always wins; a hand mark or "added" forces it on; otherwise the detector decides. */
export function isAction(note: Note, point: string, auto: boolean): boolean {
  const key = actionKey(point)
  if (!key || note.actionsHidden?.includes(key)) return false
  if (hasMarker(point) || note.actionsAdded?.includes(key)) return true
  return auto && looksLikeTask(stripMarker(point))
}

export function noteActions(note: Note, auto: boolean): ActionRow[] {
  const seen = new Set<string>()
  const rows: ActionRow[] = []
  for (const point of note.points) {
    const key = actionKey(point)
    if (seen.has(key) || !isAction(note, point, auto)) continue
    seen.add(key)
    rows.push({ key, text: stripMarker(point), done: !!note.actionsDone?.includes(key), note })
  }
  return rows
}

/** Drop state for points that no longer exist, so the lists stay small. */
export function pruneActionState(note: Note): Note {
  const keys = new Set(note.points.map(actionKey))
  const next: Note = { ...note }
  for (const field of ["actionsDone", "actionsAdded", "actionsHidden"] as const) {
    const list = note[field]?.filter((k) => keys.has(k))
    if (list?.length) next[field] = list
    else delete next[field]
  }
  return next
}
