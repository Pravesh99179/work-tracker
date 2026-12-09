import { useEffect, useRef } from "react"
import { cn } from "@/lib/utils"

/**
 * A bullet list you type into like a notes app:
 * Enter adds a bullet, Backspace on an empty bullet removes it,
 * pasting several lines makes several bullets.
 */
export function PointsEditor({ value, onChange, onSubmit, autoFocus, placeholder = "What did you work on?" }: { value: string[]; onChange: (v: string[]) => void; onSubmit?: () => void; autoFocus?: boolean; placeholder?: string }) {
  const refs = useRef<(HTMLInputElement | null)[]>([])
  const focusAt = useRef<number | null>(autoFocus ? 0 : null)
  const items = value.length ? value : [""]

  useEffect(() => {
    if (focusAt.current !== null) {
      refs.current[focusAt.current]?.focus()
      focusAt.current = null
    }
  })

  const setAt = (i: number, text: string) => onChange(items.map((p, j) => (j === i ? text : p)))

  return (
    <ul className="space-y-1">
      {items.map((p, i) => (
        <li key={i} className="group flex items-center gap-2 rounded-lg px-2 transition-colors focus-within:bg-accent/60">
          <span className={cn("size-2 shrink-0 rounded-full bg-muted-foreground/40 transition-all duration-300 ease-spring", p && "scale-125 bg-primary ring-2 ring-primary-edge/40")} />
          <input
            ref={(el) => {
              refs.current[i] = el
            }}
            value={p}
            placeholder={i === 0 ? placeholder : "Next point"}
            className="h-10 w-full bg-transparent text-base outline-none placeholder:text-muted-foreground/70"
            onChange={(e) => setAt(i, e.target.value)}
            onPaste={(e) => {
              const lines = e.clipboardData.getData("text").split(/\r?\n/).map((l) => l.replace(/^\s*[-*•\d.)]+\s*/, "").trim()).filter(Boolean)
              if (lines.length > 1) {
                e.preventDefault()
                const next = [...items.slice(0, i), ...(p ? [p] : []), ...lines, ...items.slice(i + 1)]
                focusAt.current = i + lines.length - (p ? 0 : 1)
                onChange(next)
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault()
                onSubmit?.()
              } else if (e.key === "Enter") {
                e.preventDefault()
                if (!p.trim()) return
                focusAt.current = i + 1
                onChange([...items.slice(0, i + 1), "", ...items.slice(i + 1)])
              } else if (e.key === "Backspace" && !p && items.length > 1) {
                e.preventDefault()
                focusAt.current = Math.max(0, i - 1)
                onChange(items.filter((_, j) => j !== i))
              } else if (e.key === "ArrowUp" && i > 0) {
                refs.current[i - 1]?.focus()
              } else if (e.key === "ArrowDown") {
                refs.current[i + 1]?.focus()
              }
            }}
          />
        </li>
      ))}
    </ul>
  )
}
