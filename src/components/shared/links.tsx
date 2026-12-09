import { useEffect, useRef } from "react"
import { FileSpreadsheet, FileText, GitPullRequest, Link2, MessageSquare, PenTool, Plus, Presentation, Ticket, Video, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { linkInfo, urlsIn, type LinkKind } from "@/lib/links"
import type { Link } from "@/lib/types"
import { cn } from "@/lib/utils"

export const LINK_ICON: Record<LinkKind, typeof Link2> = { ticket: Ticket, pr: GitPullRequest, doc: FileText, sheet: FileSpreadsheet, slides: Presentation, design: PenTool, video: Video, chat: MessageSquare, link: Link2 }

/** Links as small chips that open in a new tab. Anything that isn't a web link is not shown. */
export function LinkChips({ links, className }: { links?: Link[]; className?: string }) {
  const list = (links ?? []).map(linkInfo).filter((l) => l !== null)
  if (!list.length) return null
  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {list.map((l) => {
        const Icon = LINK_ICON[l.kind]
        return (
          <a
            key={l.url}
            href={l.url}
            target="_blank"
            rel="noopener noreferrer"
            title={l.url}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex h-7 max-w-full animate-pop items-center gap-1.5 rounded-full border bg-card px-2.5 text-xs font-medium transition-all duration-300 ease-spring hover:-translate-y-px hover:bg-accent"
          >
            <Icon className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="truncate">{l.label}</span>
          </a>
        )
      })}
    </div>
  )
}

const blank = (): Link => ({ url: "", label: "" })

/**
 * Editable list of links: a URL and an optional label per row. Pasting several URLs adds a row each;
 * Enter in a URL adds the next row. The label falls back to one worked out from the URL.
 */
export function LinksInput({ value, onChange, autoFocus }: { value: Link[]; onChange: (v: Link[]) => void; autoFocus?: boolean }) {
  const rows = value.length ? value : [blank()]
  const refs = useRef<(HTMLInputElement | null)[]>([])
  const focusAt = useRef<number | null>(autoFocus ? rows.length - 1 : null)
  useEffect(() => {
    if (focusAt.current !== null) {
      refs.current[focusAt.current]?.focus()
      focusAt.current = null
    }
  })
  const patch = (i: number, p: Partial<Link>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...p } : r)))
  const add = () => {
    focusAt.current = rows.length
    onChange([...rows, blank()])
  }

  return (
    <div className="space-y-2">
      {rows.map((r, i) => {
        const info = linkInfo(r)
        const Icon = LINK_ICON[info?.kind ?? "link"]
        const bad = r.url.trim() && !info
        return (
          <div key={i} className="flex animate-rise items-start gap-2">
            <span className={cn("mt-1.5 grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-muted-foreground", info && "bg-accent text-accent-foreground")}>
              <Icon className="size-4" />
            </span>
            <div className="grid min-w-0 flex-1 gap-1.5 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
              <input
                ref={(el) => {
                  refs.current[i] = el
                }}
                type="url"
                inputMode="url"
                aria-label={`Link ${i + 1}`}
                aria-invalid={!!bad}
                value={r.url}
                placeholder="Paste a doc, ticket or design link"
                onChange={(e) => patch(i, { url: e.target.value })}
                onPaste={(e) => {
                  const urls = urlsIn(e.clipboardData.getData("text"))
                  if (urls.length > 1) {
                    e.preventDefault()
                    const fresh = urls.map((url) => ({ url, label: "" }))
                    focusAt.current = i + urls.length - 1
                    onChange([...rows.slice(0, i), ...(r.url.trim() ? [r] : []), ...fresh, ...rows.slice(i + 1)])
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.metaKey && !e.ctrlKey) {
                    e.preventDefault()
                    if (r.url.trim()) add()
                  }
                }}
                className="h-10 w-full rounded-xl border bg-card px-3 text-base outline-none transition-shadow placeholder:text-muted-foreground/70 focus:border-ring focus:ring-[3px] focus:ring-ring/20 aria-invalid:border-destructive"
              />
              <input
                aria-label={`Link ${i + 1} label (optional)`}
                value={r.label}
                placeholder={info?.auto ? info.auto : "Label (optional)"}
                onChange={(e) => patch(i, { label: e.target.value })}
                className="h-10 w-full rounded-xl border bg-card px-3 text-base outline-none transition-shadow placeholder:text-muted-foreground/70 focus:border-ring focus:ring-[3px] focus:ring-ring/20"
              />
              {bad && <p className="text-xs text-destructive sm:col-span-2">That doesn't look like a web link.</p>}
            </div>
            <Button type="button" variant="ghost" size="icon-sm" className="mt-1 rounded-full" aria-label="Remove link" onClick={() => onChange(rows.filter((_, j) => j !== i))}>
              <X />
            </Button>
          </div>
        )
      })}
      <Button type="button" variant="ghost" size="sm" className="rounded-full text-muted-foreground" onClick={add}>
        <Plus /> Another link
      </Button>
    </div>
  )
}
