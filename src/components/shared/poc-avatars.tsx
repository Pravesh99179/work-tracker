import { initials, pocColor } from "@/lib/colors"
import { cn } from "@/lib/utils"

export function PocAvatars({ names, max = 4, className }: { names: string[]; max?: number; className?: string }) {
  if (!names.length) return null
  return (
    <span className={cn("inline-flex items-center", className)}>
      {names.slice(0, max).map((n) => (
        <span
          key={n}
          title={n}
          className="-ml-2 grid size-7 place-items-center rounded-full border-2 border-card text-[11px] font-semibold text-white first:ml-0"
          style={{ background: pocColor(n) }}
        >
          {initials(n)}
        </span>
      ))}
      {names.length > max && <span className="-ml-2 grid size-7 place-items-center rounded-full border-2 border-card bg-muted text-[11px] font-semibold text-muted-foreground">+{names.length - max}</span>}
    </span>
  )
}

export function ProjectDot({ color, className }: { color: string; className?: string }) {
  return <span className={cn("inline-block size-2.5 shrink-0 rounded-[3px]", className)} style={{ background: color }} />
}
