import { toast } from "sonner"
import { getState, patchNote, samePoints } from "./store"
import { supabase } from "./sync"
import type { ActionItem, ID } from "./types"

/**
 * Tidy a note with Claude: rewrite its points into clear, structured points and pull out
 * action items. Runs through the `tidy-note` Supabase Edge Function, so the Anthropic key
 * stays on the server; it needs cloud sync configured and the user signed in.
 *
 * The note is always saved first as typed; tidying updates it afterwards, keeps the
 * original wording in `rawPoints`, and offers Undo.
 */

interface TidyResult {
  points: string[]
  actions: string[]
}

const inFlight = new Set<ID>()
const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ")

/** Keep id and done state for actions Claude returns again; keep finished ones it dropped. */
function mergeActions(prev: ActionItem[], texts: string[]): ActionItem[] {
  const byText = new Map(prev.map((a) => [norm(a.text), a]))
  const next = texts.map((t) => t.trim()).filter(Boolean).map((text) => byText.get(norm(text)) ?? { id: crypto.randomUUID(), text, done: false })
  const kept = new Set(next.map((a) => a.id))
  return [...next, ...prev.filter((a) => a.done && !kept.has(a.id))]
}

/**
 * `auto`: called right after saving. Stays silent when the user isn't signed in,
 * so local-only use is not nagged. A manual run explains what is missing instead.
 */
export async function tidyNote(id: ID, { auto = false } = {}): Promise<void> {
  if (!supabase || inFlight.has(id)) return
  const { data: auth } = await supabase.auth.getSession()
  if (!auth.session) {
    if (!auto) toast.error("Sign in under Settings to tidy points with Claude")
    return
  }
  const before = getState().notes[id]
  if (!before?.points.length) return
  const sent = before.points
  const project = getState().projects[before.projectId]?.name ?? ""

  inFlight.add(id)
  const pending = auto ? undefined : toast.loading("Tidying points...")
  let settled = false
  try {
    const { data, error } = await supabase.functions.invoke<TidyResult>("tidy-note", { body: { project, points: sent } })
    if (error) {
      // Non-2xx: the function's own message is in the response body.
      const body = await (error as { context?: Response }).context?.json?.().catch(() => null)
      throw new Error(body?.error ?? error.message)
    }
    if (!data) throw new Error("No response")

    const current = getState().notes[id]
    // Edited or deleted while Claude was working: the user's newer version wins.
    if (!current || !samePoints(current.points, sent)) return

    const points = data.points.map((p) => p.trim()).filter(Boolean)
    if (!points.length) return
    const actions = mergeActions(current.actions ?? [], data.actions)
    const rewritten = !samePoints(points, sent)
    patchNote(id, { points, actions, rawPoints: rewritten ? (current.rawPoints ?? sent) : current.rawPoints })

    const open = actions.filter((a) => !a.done).length
    settled = true
    toast.success(rewritten ? "Points tidied" : "Points look good", {
      id: pending,
      description: open ? `${open} action item${open > 1 ? "s" : ""} on the Actions tab` : undefined,
      action: rewritten ? { label: "Undo", onClick: () => patchNote(id, { points: current.points, rawPoints: current.rawPoints, actions: current.actions }) } : undefined,
    })
  } catch (err) {
    settled = true
    toast.error("Couldn't tidy points", {
      id: pending,
      description: (err as Error)?.message || "Your note is saved as you typed it.",
      action: { label: "Retry", onClick: () => void tidyNote(id) },
    })
  } finally {
    inFlight.delete(id)
    if (pending !== undefined && !settled) toast.dismiss(pending)
  }
}

/** Put the note back to exactly what was typed. */
export function restoreOriginal(id: ID) {
  const note = getState().notes[id]
  if (!note?.rawPoints) return
  patchNote(id, { points: note.rawPoints, rawPoints: undefined })
}
