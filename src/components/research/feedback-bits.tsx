import { useState } from "react"
import { Check, Frown, Heart, Lightbulb, Puzzle, StickyNote, Wand2, X } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { initials, pocColor } from "@/lib/colors"
import { fmtDay } from "@/lib/dates"
import { TONE_LABEL, TONES, type FeedbackItem } from "@/lib/research"
import { setPointTone } from "@/lib/store"
import type { Tone } from "@/lib/types"
import { cn } from "@/lib/utils"

export const TONE_ICON: Record<Tone, typeof Frown> = { pain: Frown, ask: Lightbulb, love: Heart, note: StickyNote }
/** Chip fill per feedback type (DesignSystem.md → Feedback types). */
export const TONE_CHIP: Record<Tone, string> = {
  pain: "bg-destructive/10 text-destructive",
  ask: "bg-sun/25 text-foreground",
  love: "bg-primary/30 text-foreground",
  note: "bg-muted text-muted-foreground",
}
/** Solid fill per feedback type, for bars. */
export const TONE_BAR: Record<Tone, string> = { pain: "bg-destructive", ask: "bg-sun", love: "bg-primary", note: "bg-muted-foreground/35" }

export function ToneBadge({ tone, className, label = true, labelClass }: { tone: Tone; className?: string; label?: boolean; labelClass?: string }) {
  const Icon = TONE_ICON[tone]
  return (
    <span className={cn("inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2 text-xs font-medium", TONE_CHIP[tone], className)}>
      <Icon className="size-3.5 shrink-0" />
      {label && <span className={labelClass}>{TONE_LABEL[tone]}</span>}
    </span>
  )
}

/** The feedback type of a point; tap to set it by hand (a bottom sheet on phones). */
export function ToneButton({ item }: { item: Pick<FeedbackItem, "call" | "point" | "tone" | "byHand"> }) {
  const [open, setOpen] = useState(false)
  const pick = (t: Tone | null) => {
    setPointTone(item.call.id, item.point, t)
    setOpen(false)
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" aria-label={`${TONE_LABEL[item.tone]}. Change the kind of feedback`} title="Change the kind of feedback" className="shrink-0 rounded-full transition-transform duration-300 ease-spring hover:-translate-y-px">
          <ToneBadge tone={item.tone} className={cn("max-sm:size-8 max-sm:justify-center max-sm:px-0 sm:w-[6.5rem]", item.byHand && "ring-1 ring-current/30")} labelClass="max-sm:sr-only" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-56 p-1.5 max-md:w-full max-md:p-0 max-md:pb-2" title="Kind of feedback">
        {TONES.map((t) => {
          const Icon = TONE_ICON[t]
          return (
            <button key={t} type="button" onClick={() => pick(t)} className="flex h-11 w-full items-center gap-2.5 rounded-xl px-2.5 text-left text-sm hover:bg-accent md:h-9">
              <span className={cn("grid size-6 place-items-center rounded-full", TONE_CHIP[t])}>
                <Icon className="size-3.5" />
              </span>
              <span className="flex-1">{TONE_LABEL[t]}</span>
              {item.tone === t && <Check className="size-4 text-primary-text" />}
            </button>
          )
        })}
        {item.byHand && (
          <button type="button" onClick={() => pick(null)} className="mt-1 flex h-11 w-full items-center gap-2.5 rounded-xl border-t px-2.5 text-left text-sm text-muted-foreground hover:bg-accent md:h-9">
            <Wand2 className="mx-1 size-4" /> Guess automatically
          </button>
        )}
      </PopoverContent>
    </Popover>
  )
}

export function FeatureChip({ name, className }: { name: string; className?: string }) {
  return (
    <span className={cn("inline-flex max-w-full items-center gap-1 rounded-full border bg-card px-2 py-0.5 text-xs", className)}>
      <Puzzle className="size-3 shrink-0 text-muted-foreground" />
      <span className="truncate">{name}</span>
    </span>
  )
}

export function PersonAvatar({ name, className }: { name: string; className?: string }) {
  return (
    <span className={cn("grid size-9 shrink-0 place-items-center rounded-full text-xs font-semibold text-white", className)} style={{ background: pocColor(name || "?") }}>
      {initials(name) || "?"}
    </span>
  )
}

/** Stacked bar of pain / ask / love / note counts. */
export function ToneBar({ tones, max, className, noteClass }: { tones: Record<Tone, number>; max?: number; className?: string; noteClass?: string }) {
  const total = TONES.reduce((n, t) => n + tones[t], 0)
  const scale = max ?? total
  return (
    <span className={cn("flex h-1.5 overflow-hidden rounded-full", className)} role="img" aria-label={TONES.map((t) => `${tones[t]} ${TONE_LABEL[t].toLowerCase()}`).join(", ")}>
      {TONES.map((t) =>
        tones[t] ? <span key={t} className={cn("h-full transition-all duration-700", t === "note" && noteClass ? noteClass : TONE_BAR[t])} style={{ width: `${(tones[t] / Math.max(1, scale)) * 100}%` }} /> : null,
      )}
    </span>
  )
}

/** "3 pain · 2 asks · 4 love" with coloured dots, skipping zeros. */
export function ToneCounts({ tones, className }: { tones: Record<Tone, number>; className?: string }) {
  const parts = TONES.filter((t) => tones[t])
  if (!parts.length) return null
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground", className)}>
      {parts.map((t) => (
        <span key={t} className="inline-flex items-center gap-1">
          <span className={cn("size-2 rounded-full", TONE_BAR[t])} />
          {tones[t]} {t === "pain" ? "pain" : t === "ask" ? (tones[t] === 1 ? "ask" : "asks") : t === "love" ? "love" : tones[t] === 1 ? "note" : "notes"}
        </span>
      ))}
    </span>
  )
}

/** One piece of feedback: type, text, and who said it when. */
export function FeedbackRow({ item, showFeatures = true, showPerson = true, onPerson, onCall }: { item: FeedbackItem; showFeatures?: boolean; showPerson?: boolean; onPerson?: (id: string) => void; onCall?: (item: FeedbackItem) => void }) {
  return (
    <li className="flex animate-rise items-start gap-3 py-2.5 max-sm:gap-2.5">
      <ToneButton item={item} />
      <div className="min-w-0 flex-1">
        <button type="button" onClick={() => onCall?.(item)} className={cn("max-w-full text-left [overflow-wrap:anywhere] hover:underline max-sm:pt-1", item.quote && "italic")} title="Open the call">
          {item.text}
        </button>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          <span className="font-mono text-[11px] uppercase">{fmtDay(item.call.date)}</span>
          {showPerson && item.person && (
            <button type="button" onClick={() => onPerson?.(item.person!.id)} className="inline-flex min-w-0 max-w-full items-center gap-1.5 hover:text-foreground">
              <PersonAvatar name={item.person.name} className="size-4 text-[8px]" />
              <span className="shrink-0 font-medium whitespace-nowrap text-foreground">{item.person.name}</span>
              {item.person.persona && <span className="min-w-0 truncate">· {item.person.persona}</span>}
            </button>
          )}
          {showFeatures && item.features.map((f) => <FeatureChip key={f.key} name={f.name} />)}
        </div>
      </div>
    </li>
  )
}

/** Tag input for features: Enter or comma adds, suggestions come from past calls. */
export function TagInput({ value, onChange, suggestions, placeholder }: { value: string[]; onChange: (v: string[]) => void; suggestions: string[]; placeholder: string }) {
  const [text, setText] = useState("")
  const has = (p: string) => value.some((v) => v.toLowerCase() === p.toLowerCase())
  const add = (p: string) => {
    const clean = p.replace(/,/g, " ").replace(/^#+/, "").trim()
    if (clean && !has(clean)) onChange([...value, clean])
    setText("")
  }
  const q = text.trim().toLowerCase()
  const shown = suggestions.filter((p) => !has(p) && (!q || p.toLowerCase().includes(q))).slice(0, 8)
  return (
    <div>
      <div className="flex min-h-11 flex-wrap items-center gap-1.5 rounded-xl border bg-card px-2 py-1.5 transition-shadow focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/20">
        {value.map((p) => (
          <span key={p} className="inline-flex animate-pop items-center gap-1.5 rounded-full bg-secondary py-1 pr-1 pl-2.5 text-sm">
            <Puzzle className="size-3 text-muted-foreground" />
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
          placeholder={value.length ? "" : placeholder}
          className="h-8 min-w-28 flex-1 bg-transparent px-1 text-base outline-none placeholder:text-muted-foreground/70"
        />
      </div>
      {shown.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {shown.map((p) => (
            <button key={p} type="button" onClick={() => add(p)} className="rounded-full border border-dashed px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-solid hover:bg-accent hover:text-accent-foreground">
              + {p}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** Text input with a native suggestion list and quick-pick chips (persona, person). */
export function PickInput({ id, value, onChange, options, placeholder, badge, chips = true, className }: { id: string; value: string; onChange: (v: string) => void; options: string[]; placeholder: string; badge?: string; chips?: boolean; className?: string }) {
  const match = options.find((o) => o.toLowerCase() === value.trim().toLowerCase())
  return (
    <div>
      <div className="relative">
        <input
          id={id}
          value={value}
          list={`${id}-list`}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={cn("h-11 w-full rounded-xl border bg-card px-3.5 text-base outline-none transition-shadow placeholder:text-muted-foreground/70 focus:border-ring focus:ring-[3px] focus:ring-ring/20", className)}
        />
        <datalist id={`${id}-list`}>
          {options.map((o) => (
            <option key={o} value={o} />
          ))}
        </datalist>
        {badge && value.trim() && !match && <span className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full bg-accent px-2 py-0.5 text-xs text-accent-foreground">{badge}</span>}
      </div>
      {chips && options.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {options.slice(0, 6).map((o) => (
            <button key={o} type="button" onClick={() => onChange(o)} className={cn("rounded-full border px-3 py-1 text-sm transition-all hover:-translate-y-px hover:bg-accent", match === o && "border-primary bg-accent text-accent-foreground")}>
              {o}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
