export type ID = string

/** A doc, ticket, design or recording attached to a note or call. Label "" = worked out from the URL (lib/links.ts). */
export interface Link {
  url: string
  label: string
}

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
  /** Goal links set by hand, as "signalId:pointKey" (see lib/goals.ts): linked, or unlinked (wins over tags and keywords). */
  goalsAdded?: string[]
  goalsHidden?: string[]
  /** Optional time spent, in minutes. */
  minutes?: number
  /** Docs, tickets, designs... */
  links?: Link[]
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
  /** First day of the quarter the goals are measured for (YYYY-MM-DD), or "" for automatic: the current quarter, or the next one in its last month. */
  goalQuarter: string
  /** Count goal evidence from notes written before the goal quarter started. */
  goalBackfill: boolean
}

/** One measurable piece of a goal: what counts as one piece of evidence, and how many the quarter needs. */
export interface Signal {
  id: ID
  name: string
  /** Pieces of evidence the quarter needs. */
  target: number
  /** Hashtag without "#": writing it in a point always links the point here. */
  tag: string
  /** Phrases that link a point automatically. "word*" matches any ending, "a & b" needs both. */
  keywords: string[]
}

/** A goal to grow in over the quarter, e.g. a competency from a career framework. */
export interface Goal {
  id: ID
  title: string
  description: string
  order: number
  signals: Signal[]
  /** Monthly self-rating, "YYYY-MM" -> 1 Not yet · 2 Emerging · 3 Consistent · 4 Beyond. */
  ratings: Record<string, number>
  createdAt: number
  updatedAt: number
}

/** What a piece of call feedback is: a pain point, a request, something they liked, or a plain observation. */
export type Tone = "pain" | "ask" | "love" | "note"

/** Someone you talked to in user research, e.g. a customer on a discovery call. */
export interface Person {
  id: ID
  name: string
  /** Persona or segment, e.g. "Wedding photographer". "" when not set. */
  persona: string
  role: string
  company: string
  /** Email, phone or a profile link. */
  contact: string
  about: string
  createdAt: number
  updatedAt: number
}

/** Notes from one user call with one person. Feedback is derived from its points (see lib/research.ts). */
export interface Call {
  id: ID
  personId: ID
  /** Local calendar day, YYYY-MM-DD. */
  date: string
  /** Optional, e.g. "Onboarding interview". */
  title: string
  /** Features the call was about. Points without their own #tag are filed under these. */
  features: string[]
  /** Points laid out from `notes` on save (see splitNotes in lib/research.ts), or typed as bullets in older calls. */
  points: string[]
  /** The call notes as written, free-form. Kept so editing shows your own words. */
  notes?: string
  /** Recordings, docs, tickets... */
  links?: Link[]
  /** Older calls kept one recording link here; read through callLinks(). */
  link?: string
  /** Feedback type set by hand, point key -> tone (wins over marks and keywords). */
  tones?: Record<string, Tone>
  createdAt: number
  updatedAt: number
}

export interface AppData {
  version: 1
  projects: Record<ID, Project>
  notes: Record<ID, Note>
  reminders: Record<ID, Reminder>
  goals: Record<ID, Goal>
  people: Record<ID, Person>
  calls: Record<ID, Call>
  settings: Settings
}
