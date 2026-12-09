import { useSyncExternalStore } from "react"
import { actionKey, pruneActionState } from "./actions"
import { nextProjectColor } from "./colors"
import { linkKey, pruneGoalState, seedGoals } from "./goals"
import type { AppData, Goal, ID, Note, Project, Reminder, Settings } from "./types"

/**
 * A tiny local-first store. All state lives in one object, persisted to
 * localStorage under STORAGE_KEY and shared across tabs via the storage event.
 * Optional cloud sync (src/lib/sync.ts) listens to local changes and applies remote ones.
 */
export const STORAGE_KEY = "work-tracker:v1"

export const defaultSettings = (): Settings => ({ quarterStartMonth: 0, daysOff: [], nudgeAt: "18:00", theme: "system", autoActions: true, goalQuarter: "", goalBackfill: true })

const empty = (): AppData => ({
  version: 1,
  projects: {},
  notes: {},
  reminders: {},
  goals: seedGoals(),
  settings: defaultSettings(),
})

/** Data saved before goals existed gets the starting framework once; an emptied goal list stays empty. */
const withDefaults = (data: AppData): AppData => ({ ...empty(), ...data, goals: data.goals ?? seedGoals(), settings: { ...defaultSettings(), ...data.settings } })

function load(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return empty()
    return withDefaults(JSON.parse(raw) as AppData)
  } catch {
    return empty()
  }
}

let state: AppData = load()
const listeners = new Set<() => void>()

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    /* storage full or blocked: keep working in memory */
  }
}

/** Called with (prev, next) after every change made in this tab, so cloud sync can queue it. */
type ChangeListener = (prev: AppData, next: AppData) => void
const changeListeners = new Set<ChangeListener>()
export function onLocalChange(l: ChangeListener) {
  changeListeners.add(l)
  return () => changeListeners.delete(l)
}

function set(next: AppData, origin: "local" | "remote" = "local") {
  const prev = state
  state = next
  persist()
  listeners.forEach((l) => l())
  if (origin === "local") changeListeners.forEach((l) => l(prev, next))
}

/** Apply data that came from the server. Not reported to onLocalChange, so it is not pushed back. */
export function applyRemote(next: AppData) {
  set(next, "remote")
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === STORAGE_KEY) {
      state = load()
      listeners.forEach((l) => l())
    }
  })
}

export function useStore<T>(select: (s: AppData) => T): T {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => select(state),
  )
}
export const useData = () => useStore((s) => s)
export const getState = () => state

const uid = () => crypto.randomUUID()

/* ---------- projects ---------- */
export function ensureProject(name: string): ID {
  const clean = name.trim()
  const found = Object.values(state.projects).find((p) => p.name.toLowerCase() === clean.toLowerCase())
  if (found) {
    if (found.archived) updateProject(found.id, { archived: false })
    return found.id
  }
  const project: Project = {
    id: uid(),
    name: clean,
    color: nextProjectColor(Object.values(state.projects).map((p) => p.color)),
    archived: false,
    createdAt: Date.now(),
  }
  set({ ...state, projects: { ...state.projects, [project.id]: project } })
  return project.id
}
export function updateProject(id: ID, patch: Partial<Project>) {
  set({ ...state, projects: { ...state.projects, [id]: { ...state.projects[id], ...patch } } })
}

/* ---------- notes ---------- */
export type NoteInput =Pick<Note, "projectId" | "date" | "points" | "pocs" | "minutes">

/** Keep action and goal state only for points that are still there. */
const prune = (note: Note) => pruneGoalState(pruneActionState(note))

export function saveNote(input: NoteInput, id?: ID): Note {
  const now = Date.now()
  const prev = id ? state.notes[id] : undefined
  // Keep action-item state (done / added / hidden) for points that are still there.
  const note = prune({
    ...input,
    id: id ?? uid(),
    createdAt: prev?.createdAt ?? now,
    updatedAt: now,
    actionsDone: prev?.actionsDone,
    actionsAdded: prev?.actionsAdded,
    actionsHidden: prev?.actionsHidden,
    goalsAdded: prev?.goalsAdded,
    goalsHidden: prev?.goalsHidden,
  })
  set({ ...state, notes: { ...state.notes, [note.id]: note } })
  return note
}
/** Change part of a note and bump updatedAt so sync treats it as the newest edit. */
function patchNote(id: ID, patch: Partial<Note>) {
  const prev = state.notes[id]
  if (!prev) return
  set({ ...state, notes: { ...state.notes, [id]: prune({ ...prev, ...patch, updatedAt: Date.now() }) } })
}
const withKey = (list: string[] | undefined, key: string, on: boolean) => (on ? [...new Set([...(list ?? []), key])] : (list ?? []).filter((k) => k !== key))

/** Tick or untick an action item (identified by its point's key, see lib/actions.ts). */
export function setActionDone(noteId: ID, key: string, done: boolean) {
  const note = state.notes[noteId]
  if (note) patchNote(noteId, { actionsDone: withKey(note.actionsDone, key, done) })
}
/** Mark a point as an action item by hand, or take it off the list (also hides an automatic match). */
export function setPointAction(noteId: ID, point: string, on: boolean) {
  const note = state.notes[noteId]
  if (!note) return
  const key = actionKey(point)
  patchNote(noteId, {
    actionsAdded: withKey(note.actionsAdded, key, on),
    actionsHidden: withKey(note.actionsHidden, key, !on),
    ...(on ? {} : { actionsDone: withKey(note.actionsDone, key, false) }),
  })
}
export function deleteNote(id: ID): Note | undefined {
  const { [id]: removed, ...rest } = state.notes
  set({ ...state, notes: rest })
  return removed
}
export function restoreNote(note: Note) {
  set({ ...state, notes: { ...state.notes, [note.id]: note } })
}

/** Link a point to a goal signal by hand, or unlink it (which also overrides its #tag and keywords). */
export function setPointGoal(noteId: ID, point: string, signalId: ID, on: boolean) {
  const note = state.notes[noteId]
  if (!note) return
  const key = linkKey(signalId, point)
  patchNote(noteId, { goalsAdded: withKey(note.goalsAdded, key, on), goalsHidden: withKey(note.goalsHidden, key, !on) })
}

/* ---------- goals ---------- */
export function saveGoal(goal: Omit<Goal, "id" | "createdAt" | "updatedAt" | "order" | "ratings"> & Partial<Goal>): Goal {
  const prev = goal.id ? state.goals[goal.id] : undefined
  const now = Date.now()
  const order = prev?.order ?? Math.max(-1, ...Object.values(state.goals).map((g) => g.order)) + 1
  const next: Goal = { ratings: {}, ...prev, ...goal, id: prev?.id ?? uid(), order, createdAt: prev?.createdAt ?? now, updatedAt: now }
  set({ ...state, goals: { ...state.goals, [next.id]: next } })
  return next
}
export function rateGoal(id: ID, month: string, value: number | null) {
  const g = state.goals[id]
  if (!g) return
  const { [month]: _old, ...rest } = g.ratings
  set({ ...state, goals: { ...state.goals, [id]: { ...g, ratings: value ? { ...rest, [month]: value } : rest, updatedAt: Date.now() } } })
}
export function deleteGoal(id: ID): Goal | undefined {
  const { [id]: removed, ...rest } = state.goals
  set({ ...state, goals: rest })
  return removed
}
export function restoreGoal(goal: Goal) {
  set({ ...state, goals: { ...state.goals, [goal.id]: { ...goal, updatedAt: Date.now() } } })
}
/** Bring back any starting goal that was deleted, without touching edited ones. */
export function restoreStartingGoals() {
  const now = Date.now()
  const missing = Object.values(seedGoals()).filter((g) => !state.goals[g.id]).map((g) => ({ ...g, updatedAt: now }))
  set({ ...state, goals: { ...state.goals, ...Object.fromEntries(missing.map((g) => [g.id, g])) } })
  return missing.length
}

/* ---------- reminders ---------- */
export function addReminder(r: Omit<Reminder, "id" | "done">) {
  const rem: Reminder = { ...r, id: uid(), done: false }
  set({ ...state, reminders: { ...state.reminders, [rem.id]: rem } })
}
export function updateReminder(id: ID, patch: Partial<Reminder>) {
  set({ ...state, reminders: { ...state.reminders, [id]: { ...state.reminders[id], ...patch } } })
}
export function deleteReminder(id: ID): Reminder | undefined {
  const { [id]: removed, ...rest } = state.reminders
  set({ ...state, reminders: rest })
  return removed
}
export function restoreReminder(r: Reminder) {
  set({ ...state, reminders: { ...state.reminders, [r.id]: r } })
}

/* ---------- settings ---------- */
export function updateSettings(patch: Partial<Settings>) {
  set({ ...state, settings: { ...state.settings, ...patch } })
}
export function markDayOff(day: string) {
  updateSettings({ daysOff: [...new Set([...state.settings.daysOff, day])].slice(-120) })
}

/* ---------- backup ---------- */
export const exportJSON = () => JSON.stringify(state, null, 2)
export function importJSON(text: string) {
  const data = JSON.parse(text) as AppData
  if (data?.version !== 1 || typeof data.notes !== "object") throw new Error("Not a Work Tracker backup")
  set(withDefaults(data))
}
