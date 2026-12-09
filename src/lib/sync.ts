import { useSyncExternalStore } from "react"
import { createClient, type RealtimeChannel, type Session } from "@supabase/supabase-js"
import { applyRemote, defaultSettings, getState, onLocalChange } from "./store"
import type { AppData } from "./types"

/**
 * Optional cloud sync with Supabase (free tier).
 *
 * localStorage stays the working copy, so the app works offline. When signed in:
 * - every local change is queued per record ("note:<id>") with a timestamp and pushed;
 * - remote rows are pulled on start, on focus, on reconnect and on realtime events;
 * - conflicts resolve per record, last write wins; deletes are tombstones.
 *
 * Without VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY the app runs local-only.
 */

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabase =
  url && key ? createClient(url, key, { auth: { flowType: "pkce", detectSessionInUrl: true, persistSession: true } }) : null
export const syncConfigured = supabase !== null

const TABLE = "records"
const PENDING_KEY = "work-tracker:sync-pending"
const DEVICE_USER_KEY = "work-tracker:sync-user"
const CURSOR_KEY = "work-tracker:sync-cursor"

type Kind = "project" | "note" | "reminder" | "goal" | "person" | "call" | "settings"
const COLLECTIONS = { project: "projects", note: "notes", reminder: "reminders", goal: "goals", person: "people", call: "calls" } as const
/** Kinds added after the first schema. A database set up before them rejects them until the schema is updated. */
const NEWER: Partial<Record<Kind, string>> = { goal: "goals", person: "user research", call: "user research" }
type CollectionKind = keyof typeof COLLECTIONS

interface Row {
  kind: Kind
  id: string
  data: unknown
  deleted: boolean
  updated_at: number
  synced_at: string
}

/* ---------- status (for the UI) ---------- */

export interface SyncStatus {
  configured: boolean
  email: string | null
  phase: "idle" | "syncing" | "error" | "offline"
  error?: string
  lastSyncedAt?: number
}

let status: SyncStatus = { configured: syncConfigured, email: null, phase: "idle" }
const statusListeners = new Set<() => void>()
function setStatus(patch: Partial<SyncStatus>) {
  status = { ...status, ...patch }
  statusListeners.forEach((l) => l())
}
export function useSyncStatus() {
  return useSyncExternalStore(
    (l) => {
      statusListeners.add(l)
      return () => statusListeners.delete(l)
    },
    () => status,
  )
}

/* ---------- pending queue (shared by tabs via localStorage) ---------- */

type Pending = Record<string, number>
function readPending(): Pending {
  try {
    return JSON.parse(localStorage.getItem(PENDING_KEY) || "{}") as Pending
  } catch {
    return {}
  }
}
function writePending(p: Pending) {
  localStorage.setItem(PENDING_KEY, JSON.stringify(p))
}
function markPending(keys: string[], ts = Date.now()) {
  if (!keys.length) return
  const p = readPending()
  for (const k of keys) p[k] = Math.max(ts, (p[k] ?? 0) + 1)
  writePending(p)
}

const recordKey = (kind: Kind, id: string) => `${kind}:${id}`
function splitKey(k: string): [Kind, string] {
  const i = k.indexOf(":")
  return [k.slice(0, i) as Kind, k.slice(i + 1)]
}

function valueFor(data: AppData, kind: Kind, id: string): unknown {
  if (kind === "settings") return data.settings
  return data[COLLECTIONS[kind]][id]
}

/** Keys of records whose object identity changed (the store is immutable, so this is cheap). */
function diff(prev: AppData, next: AppData): string[] {
  const keys: string[] = []
  for (const kind of Object.keys(COLLECTIONS) as CollectionKind[]) {
    const a = prev[COLLECTIONS[kind]] as Record<string, unknown>
    const b = next[COLLECTIONS[kind]] as Record<string, unknown>
    if (a === b) continue
    for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) if (a[id] !== b[id]) keys.push(recordKey(kind, id))
  }
  if (prev.settings !== next.settings) keys.push(recordKey("settings", "settings"))
  return keys
}

function allKeys(data: AppData): string[] {
  const keys = [recordKey("settings", "settings")]
  for (const kind of Object.keys(COLLECTIONS) as CollectionKind[])
    for (const id of Object.keys(data[COLLECTIONS[kind]])) keys.push(recordKey(kind, id))
  return keys
}

/* ---------- pull / push ---------- */

let session: Session | null = null
let running: Promise<void> | null = null
let again = false

async function pull() {
  if (!supabase || !session) return
  const cursorKey = `${CURSOR_KEY}:${session.user.id}`
  const cursor = localStorage.getItem(cursorKey)
  const rows: Row[] = []
  const PAGE = 1000
  for (let from = 0; ; from += PAGE) {
    let q = supabase.from(TABLE).select("kind,id,data,deleted,updated_at,synced_at").order("synced_at").range(from, from + PAGE - 1)
    if (cursor) q = q.gt("synced_at", cursor)
    const { data, error } = await q
    if (error) throw error
    rows.push(...(data as Row[]))
    if (data.length < PAGE) break
  }
  if (!rows.length) return

  const pending = readPending()
  let next = getState()
  let changed = false
  for (const row of rows) {
    const k = recordKey(row.kind, row.id)
    const localTs = pending[k]
    if (localTs !== undefined) {
      if (localTs > row.updated_at) continue // local edit is newer; push will send it
      delete pending[k]
    }
    if (row.kind === "settings") {
      if (row.deleted) continue
      next = { ...next, settings: { ...defaultSettings(), ...(row.data as object) } }
    } else {
      const coll = COLLECTIONS[row.kind]
      const current = next[coll] as Record<string, unknown>
      if (row.deleted) {
        if (!(row.id in current)) continue
        const { [row.id]: _gone, ...rest } = current
        next = { ...next, [coll]: rest }
      } else {
        next = { ...next, [coll]: { ...current, [row.id]: row.data } }
      }
    }
    changed = true
  }
  writePending(pending)
  if (changed) applyRemote(next)
  localStorage.setItem(cursorKey, rows[rows.length - 1].synced_at)
}

async function push() {
  if (!supabase || !session) return
  const pending = readPending()
  const keys = Object.keys(pending)
  if (!keys.length) return
  const state = getState()
  const user_id = session.user.id
  const rows = keys.map((k) => {
    const [kind, id] = splitKey(k)
    const value = valueFor(state, kind, id)
    return { user_id, kind, id, data: value ?? null, deleted: value === undefined, updated_at: pending[k] }
  })
  // Each newer kind goes in its own batch: a database set up before it existed rejects it
  // (check constraint, code 23514), and that must not hold back notes and the rest.
  const sent: string[] = []
  const blocked = new Set<string>()
  const kinds = [...new Set(rows.map((r) => r.kind))]
  const batches = [rows.filter((r) => !NEWER[r.kind]), ...kinds.filter((k) => NEWER[k]).map((k) => rows.filter((r) => r.kind === k))]
  for (const batch of batches) {
    for (let i = 0; i < batch.length; i += 500) {
      const chunk = batch.slice(i, i + 500)
      const { error } = await supabase.from(TABLE).upsert(chunk, { onConflict: "user_id,kind,id" })
      if (error?.code === "23514" && NEWER[chunk[0].kind]) {
        blocked.add(NEWER[chunk[0].kind]!)
        break
      }
      if (error) throw error
      sent.push(...chunk.map((r) => recordKey(r.kind, r.id)))
    }
  }
  // Drop only what was sent; anything edited mid-flight keeps its newer timestamp.
  const now = readPending()
  for (const k of sent) if (now[k] === pending[k]) delete now[k]
  writePending(now)
  if (blocked.size) throw new Error(`${[...blocked].join(" and ")} need${blocked.size > 1 || [...blocked][0] === "goals" ? "" : "s"} a database update: run the alter table lines in supabase/schema.sql`)
}

/** Pull, merge, then push. Coalesces overlapping calls. */
export function syncNow(): Promise<void> {
  if (!supabase || !session) return Promise.resolve()
  if (running) {
    again = true
    return running
  }
  running = (async () => {
    do {
      again = false
      if (!navigator.onLine) {
        setStatus({ phase: "offline" })
        return
      }
      setStatus({ phase: "syncing", error: undefined })
      try {
        await pull()
        await push()
        setStatus({ phase: "idle", lastSyncedAt: Date.now() })
      } catch (e) {
        setStatus({ phase: "error", error: (e as Error).message || "Sync failed" })
        return
      }
    } while (again)
  })().finally(() => {
    running = null
  })
  return running
}

let pushTimer: ReturnType<typeof setTimeout> | undefined
function schedule(delay = 800) {
  clearTimeout(pushTimer)
  pushTimer = setTimeout(() => void syncNow(), delay)
}

/* ---------- auth ---------- */

export async function sendMagicLink(email: string) {
  if (!supabase) throw new Error("Cloud sync is not configured")
  const { error } = await supabase.auth.signInWithOtp({
    email,
    // Personal app: never create an account from the sign-in form.
    options: { emailRedirectTo: window.location.origin + window.location.pathname, shouldCreateUser: false },
  })
  if (error) throw error
}

/**
 * Sign in with the one-time code from the same email. The installed iPhone app keeps its own storage
 * and email links open in Safari, so typing the code is the only way to sign in there.
 */
export async function verifyCode(email: string, token: string) {
  if (!supabase) throw new Error("Cloud sync is not configured")
  const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" })
  if (error) throw error
}

/** Everyday sign-in on a new browser: email + password (password managers can fill both). */
export async function signInWithPassword(email: string, password: string) {
  if (!supabase) throw new Error("Cloud sync is not configured")
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
}

/** Set or change the password of the signed-in account. */
export async function setPassword(password: string) {
  if (!supabase) throw new Error("Cloud sync is not configured")
  const { error } = await supabase.auth.updateUser({ password })
  if (error) throw error
}

export async function signOut() {
  await supabase?.auth.signOut()
}

let channel: RealtimeChannel | null = null

async function onSession(next: Session | null) {
  const prevUser = session?.user.id
  session = next
  setStatus({ email: next?.user.email ?? null, phase: "idle", error: undefined })

  if (channel && prevUser !== next?.user.id) {
    void supabase?.removeChannel(channel)
    channel = null
  }
  if (!next || !supabase) return

  // First sign-in on this device: upload what is already here. Notes, goals, people and calls keep
  // their own edit time (untouched starting goals have time 1); other records get an old time so existing cloud data wins.
  if (localStorage.getItem(DEVICE_USER_KEY) !== next.user.id) {
    const state = getState()
    const pending = readPending()
    for (const k of allKeys(state)) {
      const [kind, id] = splitKey(k)
      pending[k] = kind === "settings" || kind === "project" || kind === "reminder" ? 1 : state[COLLECTIONS[kind]][id].updatedAt
    }
    writePending(pending)
    localStorage.removeItem(`${CURSOR_KEY}:${next.user.id}`)
    localStorage.setItem(DEVICE_USER_KEY, next.user.id)
  }

  if (!channel) {
    channel = supabase
      .channel(`records:${next.user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: TABLE, filter: `user_id=eq.${next.user.id}` }, () => schedule(300))
      .subscribe()
  }
  void syncNow()
}

/** Call once at startup. No-op when Supabase is not configured. */
export function startSync() {
  if (!supabase) return
  onLocalChange((prev, next) => {
    markPending(diff(prev, next))
    if (session) schedule()
  })
  supabase.auth.onAuthStateChange((event, s) => {
    if (event === "TOKEN_REFRESHED") {
      session = s
      return
    }
    // Defer: supabase-js warns against awaiting its own calls inside this callback.
    setTimeout(() => void onSession(s), 0)
  })
  window.addEventListener("online", () => void syncNow())
  window.addEventListener("focus", () => void syncNow())
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void syncNow()
  })
  setInterval(() => void syncNow(), 5 * 60_000)
}
