export type ID = string

/** A workstream you write notes against, e.g. "Payments revamp". */
export interface Project {
  id: ID
  name: string
  color: string
  archived: boolean
  createdAt: number
}

/** One note for one project on one day. Time is optional by design. */
export interface Note {
  id: ID
  projectId: ID
  /** Local calendar day, YYYY-MM-DD. */
  date: string
  points: string[]
  pocs: string[]
  /** Action-item state, as point keys (see lib/actions.ts): ticked off, marked by hand, removed from the list. */
  actionsDone?: string[]
  actionsAdded?: string[]
  actionsHidden?: string[]
  /** Optional time spent, in minutes. */
  minutes?: number
  createdAt: number
  updatedAt: number
}

export interface Reminder {
  id: ID
  text: string
  /** Local date-time, YYYY-MM-DDTHH:mm. */
  due: string
  projectId?: ID
  done: boolean
  notified?: boolean
}

export interface Settings {
  /** 0 = quarters start in January, 3 = April (Indian financial year). */
  quarterStartMonth: number
  /** Workdays the user marked as a day off, so they are not nagged about. */
  daysOff: string[]
  /** Daily nudge time, HH:mm, or "" for off. */
  nudgeAt: string
  theme: "system" | "light" | "dark"
  /** Spot follow-ups in note points automatically (free, on the device). Hand-marked points count either way. */
  autoActions: boolean
}

export interface AppData {
  version: 1
  projects: Record<ID, Project>
  notes: Record<ID, Note>
  reminders: Record<ID, Reminder>
  settings: Settings
}
