/** Project palette: vivid, distinct, readable as dots and chips in both themes. */
export const PALETTE = ["#2f5bff", "#16a34a", "#f97316", "#eab308", "#8b5cf6", "#ec4899", "#06b6d4", "#ef4444", "#14b8a6", "#64748b"]

/** Neutral fallback for a missing project. */
export const SLATE = "#64748b"

export const hash = (s: string) => {
  let h = 0
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0
  return Math.abs(h)
}
export const nextProjectColor = (used: string[]) => PALETTE.find((c) => !used.includes(c)) ?? PALETTE[used.length % PALETTE.length]
export const pocColor = (name: string) => PALETTE[(hash(name.toLowerCase()) + 3) % PALETTE.length]
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase()
