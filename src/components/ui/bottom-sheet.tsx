import { useRef, type PointerEvent } from "react"
import { Dialog as DialogPrimitive } from "radix-ui"
import { cn } from "@/lib/utils"

/**
 * Phone bottom-sheet look, shared by Dialog, Popover and Sheet (side="bottom") so every modal and
 * dropdown opens the same way below the 768px breakpoint (see useIsMobile). Apply it after any
 * caller classes so the sheet shape wins.
 */
export const BOTTOM_SHEET =
  "inset-x-0 top-auto bottom-0 left-0 w-full max-w-none sm:max-w-none translate-x-0 translate-y-0 rounded-t-3xl rounded-b-none border-x-0 border-b-0 max-h-[92dvh] overflow-y-auto overscroll-contain pb-[max(1.5rem,env(safe-area-inset-bottom))] duration-300 data-[state=open]:slide-in-from-bottom data-[state=closed]:slide-out-to-bottom"

const DISMISS_PX = 96
const DISMISS_SPEED = 0.6 // px per ms: a quick flick closes even when short

/**
 * Grab handle at the top of a bottom sheet. Drag it down to move the sheet with your finger;
 * let go past ~96px (or flick) to close, otherwise it springs back. Must sit inside a Radix
 * Dialog/Sheet/Popover-as-sheet content, which has role="dialog".
 */
export function SheetGrabber({ className }: { className?: string }) {
  const handle = useRef<HTMLDivElement>(null)
  const close = useRef<HTMLButtonElement>(null)
  const drag = useRef<{ y: number; t: number; dy: number } | null>(null)
  const panel = () => handle.current?.closest<HTMLElement>('[role="dialog"]') ?? null

  const down = (e: PointerEvent<HTMLDivElement>) => {
    const p = panel()
    if (!p) return
    drag.current = { y: e.clientY, t: performance.now(), dy: 0 }
    e.currentTarget.setPointerCapture(e.pointerId)
    p.style.transition = "none"
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const p = panel()
    if (!drag.current || !p) return
    drag.current.dy = Math.max(0, e.clientY - drag.current.y)
    p.style.transform = `translateY(${drag.current.dy}px)`
  }
  const up = () => {
    const p = panel()
    const d = drag.current
    drag.current = null
    if (!d || !p) return
    const speed = d.dy / Math.max(1, performance.now() - d.t)
    if (d.dy > DISMISS_PX || (d.dy > 24 && speed > DISMISS_SPEED)) {
      // Finish the slide from where the finger left it, then close without replaying the exit animation.
      p.style.transition = "transform 200ms var(--ease-out-soft)"
      p.style.transform = "translateY(100%)"
      setTimeout(() => {
        p.style.animation = "none"
        close.current?.click()
      }, 200)
    } else {
      p.style.transition = "transform 350ms var(--ease-spring)"
      p.style.transform = ""
    }
  }

  return (
    <div
      ref={handle}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      className={cn("flex shrink-0 cursor-grab touch-none justify-center py-2.5 active:cursor-grabbing", className)}
      aria-hidden
    >
      <div className="h-1.5 w-10 rounded-full bg-muted-foreground/30" />
      <DialogPrimitive.Close ref={close} tabIndex={-1} className="hidden" />
    </div>
  )
}
