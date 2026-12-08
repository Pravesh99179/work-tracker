import { useEffect, useMemo, useRef, useState } from "react"
import { addDays, MONTHS, parseDay, today, WEEKDAYS, ymd } from "@/lib/dates"
import { hash } from "@/lib/colors"
import { useNow } from "@/hooks/use-now"

const SCENE_KEY = "work-tracker:scene-day" // last day the scene showed, so a new day opens with the flip

/*
 * "A day in the life": a 2D line-art street with a row of flip calendars.
 * A character in headphones sits on today's calendar listening to music, hops
 * down for a stroll and sits back, on a loop. Only when the real date changes
 * (midnight with the app open, or the first visit on a new day) does he walk
 * to the next calendar, flip its page to the new date and sit on that one.
 * The sun and moon follow the real clock. Poses come from two timelines
 * (`routine` and `move`); colours are design tokens only.
 */

const H = 168 // scene height in px (1 SVG unit = 1px)
const G = 150 // ground line y
const CW = 58 // calendar width
const CH = 66 // calendar height
const SIT = 18 // hip x (relative to calendar centre) when sitting on it
const STAND = 46 // hip x when standing just right of it
const WALK_SPEED = 34 // units per second
const STRIDE = 30 // units per full walk cycle
const LISTEN = 8 // seconds of music per sitting

/* ---------- Pose ---------- */

type Limb = [number, number] // [angle from straight down, forward positive (deg); bend at knee/elbow (deg)]
type Pose = {
  x: number
  y: number // hip position
  dir: 1 | -1
  lean: number
  head: number // head tilt (deg)
  legs: [Limb, Limb] // [back, front]
  arms: [Limb, Limb]
  eyesClosed: boolean
}

const THIGH = 14,
  SHIN = 14,
  UPPER = 11,
  FORE = 10,
  TORSO = 20
const rad = (d: number) => (d * Math.PI) / 180
const lerp = (a: number, b: number, u: number) => a + (b - a) * u
const smooth = (u: number) => u * u * (3 - 2 * u)
const clamp01 = (u: number) => Math.max(0, Math.min(1, u))

/** Height of a leg from hip to foot. */
const legDrop = ([a, k]: Limb) => Math.cos(rad(a)) * THIGH + Math.cos(rad(a - k)) * SHIN
/** Put the lowest foot on the ground. */
const grounded = (p: Omit<Pose, "y">): Pose => ({ ...p, y: G - Math.max(legDrop(p.legs[0]), legDrop(p.legs[1])) })

const standPose = (x: number, dir: 1 | -1): Pose =>
  grounded({ x, dir, lean: 2, head: 0, legs: [[-2, 3], [3, 4]], arms: [[-6, 12], [8, 16]], eyesClosed: false })

const walkPose = (x: number, dir: 1 | -1, dist: number): Pose => {
  const q = (dist / STRIDE) * Math.PI * 2
  const leg = (ph: number): Limb => [24 * Math.sin(ph), 6 + 30 * Math.max(0, Math.cos(ph))]
  const arm = (ph: number): Limb => [-22 * Math.sin(ph), 18]
  return grounded({ x, dir, lean: 5, head: 2 * Math.sin(q * 2), legs: [leg(q), leg(q + Math.PI)], arms: [arm(q + Math.PI), arm(q)], eyesClosed: false })
}

const sitPose = (x: number, t: number, listening: boolean): Pose => {
  const beat = listening ? Math.sin(t * Math.PI * 2 * 1.4) : 0
  const swing = listening ? Math.sin(t * Math.PI * 2 * 0.7) * 14 : 0
  return {
    x,
    y: G - CH - 4,
    dir: 1,
    lean: 3 + beat * 3,
    head: beat * 7,
    legs: [[82, 84 + swing], [86, 88 - swing]],
    arms: [[18, 58], [30, 48 + beat * 6]],
    eyesClosed: listening,
  }
}

const stretchPose = (x: number, u: number): Pose => {
  const up = Math.sin(Math.PI * u)
  const p = standPose(x, 1)
  return { ...p, lean: -6 * up, head: -10 * up, arms: [[lerp(-6, 172, up), lerp(12, 6, up)], [lerp(8, 162, up), lerp(16, 10, up)]], eyesClosed: up > 0.5 }
}

const mixLimb = (a: Limb, b: Limb, u: number): Limb => [lerp(a[0], b[0], u), lerp(a[1], b[1], u)]
const mixPose = (a: Pose, b: Pose, u: number, hop = 0): Pose => ({
  x: lerp(a.x, b.x, u),
  y: lerp(a.y, b.y, u) - hop * Math.sin(Math.PI * u),
  dir: u < 0.5 ? a.dir : b.dir,
  lean: lerp(a.lean, b.lean, u),
  head: lerp(a.head, b.head, u),
  legs: [mixLimb(a.legs[0], b.legs[0], u), mixLimb(a.legs[1], b.legs[1], u)],
  arms: [mixLimb(a.arms[0], b.arms[0], u), mixLimb(a.arms[1], b.arms[1], u)],
  eyesClosed: u < 0.5 ? a.eyesClosed : b.eyesClosed,
})

/* ---------- Timeline ---------- */

type Seg =
  | { kind: "listen"; dur: number; at: number }
  | { kind: "hop"; dur: number; from: number; to: number; down: boolean }
  | { kind: "walk"; dur: number; from: number; to: number }
  | { kind: "stretch"; dur: number; at: number }
  | { kind: "idle"; dur: number; at: number }
  | { kind: "flip"; dur: number; at: number }

const walk = (from: number, to: number): Seg => ({ kind: "walk", from, to, dur: Math.abs(to - from) / WALK_SPEED })

type Timeline = { segs: Seg[]; starts: number[]; total: number }
const timeline = (segs: Seg[]): Timeline => {
  const starts: number[] = []
  let total = 0
  for (const s of segs) {
    starts.push(total)
    total += s.dur
  }
  return { segs, starts, total }
}

/** Positions are relative to the calendar he sits on (x = 0); the next one is at x = gap. */
function buildScene(gap: number) {
  const stroll = STAND + Math.min(80, gap * 0.4)
  // The daily loop: listen, stroll, stretch, come back, listen again.
  const routine = timeline([
    { kind: "listen", dur: LISTEN, at: SIT },
    { kind: "hop", dur: 0.7, from: SIT, to: STAND, down: true },
    walk(STAND, stroll),
    { kind: "stretch", dur: 1.6, at: stroll },
    walk(stroll, STAND),
    { kind: "idle", dur: 0.4, at: STAND },
    { kind: "hop", dur: 0.7, from: STAND, to: SIT, down: false },
    { kind: "listen", dur: LISTEN, at: SIT },
  ])
  // Runs once when the date changes: over to the next calendar, flip, sit.
  const move = timeline([
    { kind: "hop", dur: 0.7, from: SIT, to: STAND, down: true },
    walk(STAND, gap - 44),
    { kind: "flip", dur: 1.8, at: gap - 44 },
    walk(gap - 44, gap + STAND),
    { kind: "hop", dur: 0.7, from: gap + STAND, to: gap + SIT, down: false },
  ])
  const flippedAt = move.starts[3] // the new page is showing from here on
  return { routine, move, flippedAt }
}

type Frame = { pose: Pose; flip: number; listening: boolean; listenStart: number }

function frameAt({ segs, starts }: Timeline, t: number): Frame {
  let i = segs.length - 1
  while (i > 0 && t < starts[i]) i--
  const s = segs[i]
  const lt = t - starts[i]
  const u = clamp01(lt / s.dur)
  let pose: Pose
  let flip = 0
  switch (s.kind) {
    case "listen":
      pose = sitPose(s.at, t, true)
      break
    case "idle":
      pose = standPose(s.at, 1)
      break
    case "stretch":
      pose = stretchPose(s.at, u)
      break
    case "walk": {
      const dir = s.to >= s.from ? 1 : -1
      const x = lerp(s.from, s.to, u)
      pose = walkPose(x, dir, Math.abs(x - s.from))
      break
    }
    case "hop": {
      const e = smooth(u)
      const sit = sitPose(s.down ? s.from : s.to, t, false)
      const stand = standPose(s.down ? s.to : s.from, 1)
      pose = s.down ? mixPose(sit, stand, e, 10) : mixPose(stand, sit, e, 18)
      break
    }
    case "flip": {
      // reach up (0-.3), page swings over (.25-.8), arm comes back down (.8-1)
      const reach = u < 0.3 ? smooth(u / 0.3) : u > 0.8 ? 1 - smooth((u - 0.8) / 0.2) : 1
      flip = smooth(clamp01((u - 0.25) / 0.55))
      const p = standPose(s.at, 1)
      pose = { ...p, lean: -4 * reach, head: -12 * reach, arms: [p.arms[0], [lerp(8, 150 - flip * 30, reach), lerp(16, 4, reach)]] }
      break
    }
  }
  const listening = s.kind === "listen"
  return { pose, flip, listening, listenStart: listening ? starts[i] : 0 }
}

/** Sun position (0 = 6:00, 1 = 18:00) and how much night it is, from the real clock. */
function sky(now: Date) {
  const h = now.getHours() + now.getMinutes() / 60
  return { sun: clamp01((h - 6) / 12), night: clamp01(Math.max((h - 18) / 0.75, (6 - h) / 0.75)) }
}

/* ---------- Drawing ---------- */

const pt = (x: number, y: number, a: number, len: number): [number, number] => [x + Math.sin(rad(a)) * len, y + Math.cos(rad(a)) * len]

function Limbs({ x, y, limb, l1, l2, color, width, up, end }: { x: number; y: number; limb: Limb; l1: number; l2: number; color: string; width: number; up?: boolean; end?: string }) {
  const [a, k] = limb
  const [jx, jy] = pt(x, y, a, l1)
  const [ex, ey] = pt(jx, jy, up ? a + k : a - k, l2)
  return (
    <g>
      <polyline points={`${x},${y} ${jx},${jy} ${ex},${ey}`} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
      {end && <circle cx={ex} cy={ey} r={up ? 2.4 : 2.6} fill={end} />}
    </g>
  )
}

function Character({ pose }: { pose: Pose }) {
  const { x, y, dir, lean, head, legs, arms, eyesClosed } = pose
  // Draw facing right around (0, y), then mirror for dir = -1.
  const [sx, sy] = [Math.sin(rad(lean)) * TORSO, y - Math.cos(rad(lean)) * TORSO]
  const [hx, hy] = [sx + Math.sin(rad(lean + head)) * 10, sy - Math.cos(rad(lean + head)) * 10]
  const back = { filter: "brightness(0.82)" }
  const shoe = "var(--foreground)"
  return (
    <g transform={`translate(${x} 0) scale(${dir} 1)`}>
      <ellipse cx={0} cy={G + 1} rx={14} ry={2.5} fill="var(--foreground)" opacity={0.08 * clamp01(1 - (G - 28 - y) / 50)} />
      <g style={back}>
        <Limbs x={sx} y={sy + 2} limb={arms[0]} l1={UPPER} l2={FORE} color="var(--jacket)" width={4.5} up end="var(--skin)" />
        <Limbs x={0} y={y} limb={legs[0]} l1={THIGH} l2={SHIN} color="var(--denim)" width={5.5} end={shoe} />
      </g>
      {/* torso: jacket */}
      <line x1={0} y1={y} x2={sx} y2={sy} stroke="var(--jacket)" strokeWidth={11} strokeLinecap="round" />
      <Limbs x={0} y={y} limb={legs[1]} l1={THIGH} l2={SHIN} color="var(--denim)" width={5.5} end={shoe} />
      {/* head */}
      <g transform={`rotate(${head} ${sx} ${sy})`}>
        <line x1={sx} y1={sy} x2={sx + Math.sin(rad(lean)) * 3} y2={sy - 3} stroke="var(--skin)" strokeWidth={4} strokeLinecap="round" />
      </g>
      <g transform={`rotate(${lean + head} ${hx} ${hy})`}>
        <circle cx={hx} cy={hy} r={7} fill="var(--skin)" />
        <path d={`M${hx - 7} ${hy + 3} A7 7 0 0 1 ${hx + 5.5} ${hy - 4.5} Q${hx + 1} ${hy - 3.5} ${hx - 1.5} ${hy - 1} Q${hx - 4} ${hy + 1} ${hx - 5} ${hy + 4} Z`} fill="var(--hair)" />
        {eyesClosed ? <path d={`M${hx + 2.4} ${hy - 0.4} q1 1 2 0`} fill="none" stroke="var(--foreground)" strokeWidth={0.9} strokeLinecap="round" /> : <circle cx={hx + 3.4} cy={hy - 0.6} r={0.95} fill="var(--foreground)" />}
        <path d={`M${hx + 6.6} ${hy + 1.5} q1.6 0.6 0.2 1.4`} fill="none" stroke="var(--skin)" strokeWidth={1.2} strokeLinecap="round" />
        {/* headphones: band over the top, cup on the ear */}
        <path d={`M${hx - 1.5} ${hy - 1} C${hx - 4} ${hy - 11} ${hx + 5} ${hy - 12} ${hx + 3.5} ${hy - 6}`} fill="none" stroke="var(--foreground)" strokeWidth={1.8} strokeLinecap="round" />
        <rect x={hx - 4} y={hy - 3} width={5.5} height={7.5} rx={2.2} fill="var(--sun)" stroke="var(--foreground)" strokeWidth={1} />
      </g>
      <Limbs x={sx} y={sy + 2} limb={arms[1]} l1={UPPER} l2={FORE} color="var(--jacket)" width={4.5} up end="var(--skin)" />
    </g>
  )
}

function Page({ date, active, cover }: { date: Date; active: boolean; cover?: boolean }) {
  const top = G - CH
  return (
    <g>
      <rect x={-CW / 2} y={top} width={CW} height={CH} rx={7} fill="var(--card)" stroke="var(--muted-foreground)" strokeWidth={1.4} />
      <path d={`M${-CW / 2} ${top + 18} V${top + 7} a7 7 0 0 1 7 -7 H${CW / 2 - 7} a7 7 0 0 1 7 7 V${top + 18} Z`} fill={active ? "var(--primary)" : "var(--secondary)"} stroke="var(--muted-foreground)" strokeWidth={1.4} />
      <text x={0} y={top + 13} textAnchor="middle" className="font-mono" fontSize={8} letterSpacing={1.2} fill={active ? "var(--primary-foreground)" : "var(--muted-foreground)"}>
        {MONTHS[date.getMonth()].toUpperCase()}
      </text>
      {cover ? (
        <text x={0} y={G - 22} textAnchor="middle" fontSize={24} fontWeight={600} fill="var(--muted-foreground)" opacity={0.5}>
          ?
        </text>
      ) : (
        <>
          <text x={0} y={G - 21} textAnchor="middle" fontSize={26} fontWeight={600} fill="var(--foreground)" letterSpacing={-0.5}>
            {date.getDate()}
          </text>
          <text x={0} y={G - 9} textAnchor="middle" className="font-mono" fontSize={7} letterSpacing={1} fill="var(--muted-foreground)">
            {WEEKDAYS[date.getDay()].toUpperCase()}
          </text>
        </>
      )}
    </g>
  )
}

function Calendar({ x, date, active, cover, flip }: { x: number; date: Date; active: boolean; cover: boolean; flip?: number }) {
  const top = G - CH
  const s = flip === undefined ? 1 : Math.cos(Math.PI * flip)
  return (
    <g transform={`translate(${x} 0)`}>
      {/* page stack */}
      <path d={`M${-CW / 2 + 2} ${G + 0.5} h${CW - 4} M${-CW / 2 + 4} ${G + 2.5} h${CW - 8}`} stroke="var(--muted-foreground)" strokeWidth={1} opacity={0.5} />
      {/* revealed page underneath while flipping */}
      {flip !== undefined && <Page date={date} active={active} />}
      {flip === undefined ? (
        <Page date={date} active={active} cover={cover} />
      ) : s > 0 ? (
        <g transform={`translate(0 ${top}) scale(1 ${s}) translate(0 ${-top})`}>
          <Page date={date} active={false} cover />
        </g>
      ) : (
        <g transform={`translate(0 ${top}) scale(1 ${s}) translate(0 ${-top})`} opacity={1 - flip}>
          <rect x={-CW / 2} y={top} width={CW} height={CH} rx={7} fill="var(--surface)" stroke="var(--muted-foreground)" strokeWidth={1.4} />
        </g>
      )}
      {/* binding rings */}
      {[-14, 14].map((r) => (
        <rect key={r} x={r - 2} y={top - 5} width={4} height={9} rx={2} fill="var(--card)" stroke="var(--foreground)" strokeWidth={1.4} />
      ))}
    </g>
  )
}

/** Faint parallax street behind the calendars, generated from the block index. */
function Street({ offset, width }: { offset: number; width: number }) {
  const B = 92
  const first = Math.floor(-offset / B) - 1
  const items = []
  for (let b = first; b < first + Math.ceil(width / B) + 3; b++) {
    const h = hash(`blk${b}`)
    const x = b * B + offset
    const kind = h % 5
    if (kind <= 1) {
      const w = 30 + (h % 4) * 6,
        bh = 46 + ((h >> 3) % 5) * 10,
        rows = Math.floor((bh - 14) / 11)
      items.push(
        <g key={b}>
          <rect x={x} y={G - bh} width={w} height={bh} />
          {kind === 0 && <path d={`M${x - 3} ${G - bh} h${w + 6} M${x + w / 2 - 6} ${G - bh} v-6 h12 v6`} />}
          {Array.from({ length: rows }, (_, r) => (
            <path key={r} d={`M${x + 6} ${G - bh + 9 + r * 11} h${w / 2 - 9} m6 0 h${w / 2 - 9}`} strokeWidth={3} opacity={0.6} />
          ))}
        </g>,
      )
    } else if (kind === 2) {
      items.push(
        <g key={b}>
          <path d={`M${x + 20} ${G} v-18`} />
          <ellipse cx={x + 20} cy={G - 26} rx={9} ry={11} />
          <path d={`M${x + 52} ${G} v-34 q0 -5 7 -5`} />
          <circle cx={x + 59} cy={G - 37} r={2} />
        </g>,
      )
    } else if (kind === 3) {
      items.push(
        <g key={b}>
          <path d={`M${x + 8} ${G} v-38 m-6 6 v-12 h12 v12 z`} />
          <path d={`M${x + 30} ${G - 8} h22 m-20 0 v8 m18 -8 v8 M${x + 30} ${G - 12} h22`} />
        </g>,
      )
    } else {
      items.push(
        <g key={b}>
          <rect x={x + 6} y={G - 34} width={44} height={34} />
          <path d={`M${x + 2} ${G - 34} l26 -16 l26 16`} />
          <rect x={x + 22} y={G - 16} width={10} height={16} />
          <circle cx={x + 74} cy={G - 6} r={6} />
          <circle cx={x + 88} cy={G - 6} r={6} />
          <path d={`M${x + 74} ${G - 6} l6 -9 h6 l2 9 m-8 -9 l-2 -3`} />
        </g>,
      )
    }
  }
  return (
    <g fill="none" stroke="var(--muted-foreground)" strokeWidth={1.2} strokeLinecap="round" strokeLinejoin="round" opacity={0.28}>
      {items}
    </g>
  )
}

function Notes({ t, start, x, y }: { t: number; start: number; x: number; y: number }) {
  const out = []
  const every = 0.85,
    life = 2.6
  const since = t - start
  for (let k = Math.max(0, Math.floor((since - life) / every)); k * every <= since; k++) {
    const a = since - k * every
    if (a < 0 || a > life) continue
    const u = a / life
    out.push(
      <text key={k} x={x + 4 + u * 26 + Math.sin(a * 3 + k) * 3} y={y - 6 - u * 40} fontSize={k % 2 ? 11 : 13} fill="var(--primary-text)" opacity={Math.sin(Math.PI * u)}>
        {k % 3 === 1 ? "♫" : "♪"}
      </text>,
    )
  }
  return <g>{out}</g>
}

function Sky({ width, sun, night }: { width: number; sun: number; night: number }) {
  const sx = lerp(width * 0.08, width * 0.92, sun)
  const sy = 44 - Math.sin(Math.PI * sun) * 30
  const mx = width * 0.82
  return (
    <g>
      <circle cx={sx} cy={sy} r={8} fill="var(--sun)" opacity={1 - night} />
      <g opacity={night} transform={`translate(${mx} 26)`}>
        <path d="M0 -9 a9 9 0 1 0 8 13 a7 7 0 1 1 -8 -13 z" fill="var(--muted-foreground)" opacity={0.7} />
        {[
          [-40, 4],
          [-70, -8],
          [26, 12],
          [-110, 10],
        ].map(([a, b]) => (
          <circle key={a} cx={a} cy={b} r={1.1} fill="var(--muted-foreground)" />
        ))}
      </g>
    </g>
  )
}

/* ---------- Scene ---------- */

function useReducedMotion() {
  const [reduced, setReduced] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches)
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)")
    const on = () => setReduced(m.matches)
    m.addEventListener("change", on)
    return () => m.removeEventListener("change", on)
  }, [])
  return reduced
}

export function DayScene({ className }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(720)
  const [time, setTime] = useState(2.5) // seconds the scene has been animating
  const reduced = useReducedMotion()
  const now = useNow(30000)
  const todayStr = ymd(now)
  // The day he's sitting on. On the first visit of a new day start from yesterday, so he flips over to today.
  const [onDay, setOnDay] = useState(() => {
    const t = today()
    const last = localStorage.getItem(SCENE_KEY)
    return last && last < t ? ymd(addDays(parseDay(t), -1)) : t
  })
  const [routineStart, setRoutineStart] = useState(0)
  const [moveStart, setMoveStart] = useState<number | null>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, Math.round(e.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Advance time only while the scene is on screen (rAF already pauses in background tabs).
  useEffect(() => {
    const el = ref.current
    if (reduced || !el) return
    let raf = 0,
      last = 0,
      visible = true
    const tick = (now: number) => {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0
      last = now
      setTime((t) => t + dt)
      raf = requestAnimationFrame(tick)
    }
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting === visible) return
      visible = e.isIntersecting
      cancelAnimationFrame(raf)
      last = 0
      if (visible) raf = requestAnimationFrame(tick)
    })
    io.observe(el)
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
    }
  }, [reduced])

  const gap = Math.round(Math.min(260, Math.max(170, width * 0.42)))
  const anchor = Math.round(Math.min(width * 0.32, 300)) // screen x of the calendar he sits on
  const scene = useMemo(() => buildScene(gap), [gap])

  // The real date moved past the calendar he's on: start the walk-and-flip.
  useEffect(() => {
    if (reduced) {
      setOnDay(todayStr)
      setMoveStart(null)
    } else if (onDay < todayStr && moveStart === null) setMoveStart(time)
  }, [reduced, onDay, todayStr, moveStart, time])

  // Walk-and-flip finished: he now sits on the next day and the daily loop starts over.
  useEffect(() => {
    if (moveStart === null || time - moveStart < scene.move.total) return
    setOnDay((d) => ymd(addDays(parseDay(d), 1)))
    setMoveStart(null)
    setRoutineStart(time)
  }, [moveStart, time, scene.move.total])

  useEffect(() => {
    if (onDay === todayStr) localStorage.setItem(SCENE_KEY, todayStr)
  }, [onDay, todayStr])

  const moving = moveStart !== null && !reduced
  const mt = moving ? time - moveStart : 0
  const rt = reduced ? 2.5 : (time - routineStart) % scene.routine.total
  const f = moving ? frameAt(scene.move, mt) : frameAt(scene.routine, rt)
  const flipped = moving && mt >= scene.flippedAt
  const cam = moving ? gap * smooth(clamp01(mt / (scene.move.total - 0.4))) : 0
  const { sun, night } = sky(now)
  const base = parseDay(onDay)
  const camX = anchor - cam // world x 0 (the calendar he sits on) → screen
  const dayIndex = Math.round((base.getTime() - parseDay("2000-01-01").getTime()) / 864e5) // stable street offset per day

  const cals = []
  for (let i = Math.floor(-camX / gap) - 1; i <= Math.ceil((width - camX) / gap) + 1; i++) {
    const date = addDays(base, i)
    const isNext = i === 1
    const doneFlipping = flipped
    cals.push(
      <Calendar
        key={ymd(date)}
        x={camX + i * gap}
        date={date}
        active={i === 0 ? !doneFlipping : isNext && doneFlipping}
        cover={i >= 1 && !(isNext && doneFlipping)}
        flip={isNext && f.flip > 0 && f.flip < 1 ? f.flip : undefined}
      />,
    )
  }

  // Head position for the music notes (sitting pose, facing right).
  const p = f.pose
  const headX = camX + p.x + Math.sin(rad(p.lean)) * (TORSO + 10)
  const headY = p.y - Math.cos(rad(p.lean)) * (TORSO + 10)

  return (
    <div ref={ref} className={className} aria-hidden="true">
      <svg width="100%" height={H} viewBox={`0 0 ${width} ${H}`} className="block overflow-visible select-none">
        <Sky width={width} sun={sun} night={night} />
        <Street offset={anchor - (dayIndex * gap + cam) * 0.45} width={width} />
        <line x1={0} y1={G + 0.5} x2={width} y2={G + 0.5} stroke="var(--muted-foreground)" strokeWidth={1.4} opacity={0.6} />
        {Array.from({ length: Math.ceil(width / 46) + 2 }, (_, k) => {
          const x = (((camX - dayIndex * gap) % 46) + 46) % 46 - 46 + k * 46
          return <line key={k} x1={x} y1={G + 9} x2={x + 18} y2={G + 9} stroke="var(--muted-foreground)" strokeWidth={1.2} opacity={0.25} strokeLinecap="round" />
        })}
        {cals}
        <g transform={`translate(${camX} 0)`}>
          <Character pose={p} />
        </g>
        {f.listening && !reduced && <Notes t={rt} start={f.listenStart} x={headX} y={headY} />}
      </svg>
    </div>
  )
}
