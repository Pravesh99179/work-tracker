export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

const pad = (n: number) => String(n).padStart(2, "0")

/** Local YYYY-MM-DD (never toISOString, which is UTC). */
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const parseDay = (s: string) => {
  const [y, m, d] = s.split("-").map(Number)
  return new Date(y, m - 1, d)
}
export const today = () => ymd(new Date())
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
export const isWeekend = (d: Date) => d.getDay() === 0 || d.getDay() === 6

export const fmtDay = (s: string) => {
  const d = parseDay(s)
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`
}
export const fmtDayLong = (s: string) => {
  const d = parseDay(s)
  const t = today()
  if (s === t) return "Today"
  if (s === ymd(addDays(new Date(), -1))) return "Yesterday"
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`
}
export const fmtDateTime = (s: string) => {
  const d = new Date(s)
  return `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}, ${pad(d.getHours())}:${pad(d.getMinutes())}`
}
export const toLocalInput = (d: Date) => `${ymd(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`

export const fmtMinutes = (m: number) => {
  if (!m) return "0h"
  const h = Math.floor(m / 60)
  const r = Math.round(m % 60)
  return h ? (r ? `${h}h ${r}m` : `${h}h`) : `${r}m`
}

/* Quarters, with a configurable starting month (0 = Jan, 3 = Apr). */
export function quarterStart(d: Date, startMonth: number) {
  const k = Math.floor(((d.getMonth() - startMonth + 12) % 12) / 3)
  let y = d.getFullYear()
  if (d.getMonth() < startMonth) y--
  return new Date(y, startMonth + k * 3, 1)
}
export const quarterEnd = (q: Date) => new Date(q.getFullYear(), q.getMonth() + 3, 1)
export const shiftQuarter = (q: Date, n: number) => new Date(q.getFullYear(), q.getMonth() + 3 * n, 1)
export function quarterLabel(q: Date, startMonth: number, long = false) {
  const n = Math.floor(((q.getMonth() - startMonth + 12) % 12) / 3) + 1
  const fyStart = q.getMonth() >= startMonth ? q.getFullYear() : q.getFullYear() - 1
  const year = startMonth ? ` FY${String(fyStart).slice(2)}-${String(fyStart + 1).slice(2)}` : ` ${q.getFullYear()}`
  if (!long) return `Q${n}${year}`
  const last = new Date(q.getFullYear(), q.getMonth() + 2, 1)
  return `Q${n}${year} · ${MONTHS[q.getMonth()]} – ${MONTHS[last.getMonth()]} ${last.getFullYear()}`
}
export const inRange = (day: string, from: Date, to: Date) => {
  const d = parseDay(day)
  return d >= from && d < to
}
/** Whole months from a to b (both firsts of a month), e.g. a quarter apart = 3. */
export const monthsBetween = (a: Date, b: Date) => (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth()
