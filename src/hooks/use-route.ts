import { useEffect, useState } from "react"

export const ROUTES = ["today", "calendar", "actions", "goals", "research", "summary", "projects", "reminders"] as const
export type Route = (typeof ROUTES)[number]

const read = (): Route => {
  const h = location.hash.slice(1) as Route
  return ROUTES.includes(h) ? h : "today"
}

/** Hash routing: #today, #calendar, #actions, ... so views can be bookmarked without a router dependency. */
export function useRoute() {
  const [route, setRoute] = useState<Route>(read)
  useEffect(() => {
    const on = () => {
      setRoute(read())
      window.scrollTo({ top: 0 })
    }
    window.addEventListener("hashchange", on)
    return () => window.removeEventListener("hashchange", on)
  }, [])
  return route
}
export const go = (r: Route) => {
  location.hash = r
}
