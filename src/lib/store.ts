import { useSyncExternalStore } from "react"
import { nextProjectColor } from "./colors"
import type { AppData, ID, Note, Project, Reminder, Settings } from "./types"

/**
 * A tiny local-first store. All state lives in one object, persisted to
 * localStorage under STORAGE_KEY and shared across tabs via the storage event.
 * Optional cloud sync (src/lib/sync.ts) listens to local changes and applies remote ones.
 */
export const STORAGE_KEY = "work-tracker:v1"

export const defaultSettings = (): Settings => ({ quarterStartMonth: 0, daysOff: [], nudgeAt: "18:00", theme: "system", autoTidy: true })

const empty = (): AppData => ({
  version: 1,
  projects: {},
  notes: {},
  reminders: {},
  settings: defaultSettings(),
})

function load(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return empty()
    const data = JSON.parse(raw) as AppData
    return { ...empty(), ...data, settings: { ...empty().settings, ...data.settings } }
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
export const samePoints = (a: string[], b: string[]) => a.length === b.length && a.every((p, i) => p === b[i])

export type NoteInput =Pick<Note, "projectId" | "date" | "points" | "pocs" | "minutes">

export function saveNote(input: NoteInput, id?: ID): Note {
  const now = Date.now()
  const prev = id ? state.notes[id] : undefined
  const note: Note = { ...input, id: id ?? uid(), createdAt: prev?.createdAt ?? now, updatedAt: now }
  if (prev?.actions) note.actions = prev.actions
  // The original wording only stays meaningful while the points are the rewrite it belongs to.
  if (prev?.rawPoints && samePoints(prev.points, input.points)) note.rawPoints = prev.rawPoints
  set({ ...state, notes: { ...state.notes, [note.id]: note } })
  return note
}
/** Change part of a note and bump updatedAt so sync treats it as the newest edit. */
export function patchNote(id: ID, patch: Partial<Omit<Note, "id" | "createdAt" | "updatedAt">>): Note | undefined {
  const prev = state.notes[id]
  if (!prev) return undefined
  const note: Note = { ...prev, ...patch, updatedAt: Date.now() }
  set({ ...state, notes: { ...state.notes, [id]: note } })
  return note
}
export function setActionDone(noteId: ID, actionId: ID, done: boolean) {
  const note = state.notes[noteId]
  if (!note?.actions) return
  patchNote(noteId, { actions: note.actions.map((a) => (a.id === actionId ? { ...a, done } : a)) })
}
export function deleteNote(id: ID): Note | undefined {
  const { [id]: removed, ...rest } = state.notes
  set({ ...state, notes: rest })
  return removed
}
export function restoreNote(note: Note) {
  set({ ...state, notes: { ...state.notes, [note.id]: note } })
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
  set({ ...empty(), ...data, settings: { ...empty().settings, ...data.settings } })
}
