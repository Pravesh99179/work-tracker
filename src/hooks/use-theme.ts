import { useEffect } from "react"
import { useStore } from "@/lib/store"

/** Applies the .dark class from settings.theme, following the OS when set to "system". */
export function useThemeClass() {
  const theme = useStore((s) => s.settings.theme)
  useEffect(() => {
    const mq = matchMedia("(prefers-color-scheme: dark)")
    const apply = () => document.documentElement.classList.toggle("dark", theme === "dark" || (theme === "system" && mq.matches))
    apply()
    mq.addEventListener("change", apply)
    return () => mq.removeEventListener("change", apply)
  }, [theme])
}
