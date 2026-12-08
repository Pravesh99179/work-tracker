import { useEffect, useState } from "react"

export function useIsMobile(breakpoint = 768) {
  const [mobile, setMobile] = useState(() => typeof window !== "undefined" && window.innerWidth < breakpoint)
  useEffect(() => {
    const mq = matchMedia(`(max-width: ${breakpoint - 1}px)`)
    const on = () => setMobile(mq.matches)
    on()
    mq.addEventListener("change", on)
    return () => mq.removeEventListener("change", on)
  }, [breakpoint])
  return mobile
}
