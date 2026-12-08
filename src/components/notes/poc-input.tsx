import { useMemo, useState } from "react"
import { X } from "lucide-react"
import { pocColor } from "@/lib/colors"
import { useStore } from "@/lib/store"

/** Tag input for people. Enter or comma adds; suggestions come from past notes. */
export function PocInput({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [text, setText] = useState("")
  const notes = useStore((s) => s.notes)
  const known = useMemo(() => {
    const count = new Map<string, number>()
    for (const n of Object.values(notes)) for (const p of n.pocs) count.set(p, (count.get(p) ?? 0) + 1)
    return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([p]) => p)
  }, [notes])
  const has = (p: string) => value.some((v) => v.toLowerCase() === p.toLowerCase())
  const add = (p: string) => {
    const clean = p.replace(/,/g, " ").trim()
    if (clean && !has(clean)) onChange([...value, clean])
    setText("")
  }
  const q = text.trim().toLowerCase()
  const suggestions = known.filter((p) => !has(p) && (!q || p.toLowerCase().includes(q))).slice(0, 6)

  return (
    <div>
      <div className="flex min-h-11 flex-wrap items-center gap-1.5 rounded-xl border bg-card px-2 py-1.5 transition-shadow focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/20">
        {value.map((p) => (
          <span key={p} className="inline-flex animate-in items-center gap-1.5 rounded-full bg-accent py-1 pr-1 pl-2.5 text-sm text-accent-foreground zoom-in-90">
            <span className="size-2 rounded-full" style={{ background: pocColor(p) }} />
            {p}
            <button type="button" aria-label={`Remove ${p}`} className="grid size-5 place-items-center rounded-full hover:bg-background/60" onClick={() => onChange(value.filter((v) => v !== p))}>
              <X className="size-3" />
            </button>
          </span>
        ))}
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault()
              add(text)
            } else if (e.key === "Backspace" && !text && value.length) onChange(value.slice(0, -1))
          }}
          onBlur={() => text.trim() && add(text)}
          placeholder={value.length ? "" : "Who did you work with?"}
          className="h-8 min-w-28 flex-1 bg-transparent px-1 text-base outline-none placeholder:text-muted-foreground/70"
        />
      </div>
      {suggestions.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {suggestions.map((p) => (
            <button key={p} type="button" onClick={() => add(p)} className="rounded-full border border-dashed px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-solid hover:bg-accent hover:text-accent-foreground">
              + {p}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
