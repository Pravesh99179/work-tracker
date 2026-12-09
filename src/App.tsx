import { useCallback } from "react"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { AppShell } from "@/components/layout/app-shell"
import { ComposerProvider, useComposer } from "@/components/notes/composer-context"
import { Alerts } from "@/components/shared/alerts"
import { useNotifier } from "@/hooks/use-notifier"
import { useRoute } from "@/hooks/use-route"
import { useThemeClass } from "@/hooks/use-theme"
import { ActionsView } from "@/views/actions-view"
import { CalendarView } from "@/views/calendar-view"
import { GoalsView } from "@/views/goals-view"
import { ProjectsView } from "@/views/projects-view"
import { RemindersView } from "@/views/reminders-view"
import { ResearchView } from "@/views/research-view"
import { SummaryView } from "@/views/summary-view"
import { TodayView } from "@/views/today-view"

function Views() {
  const route = useRoute()
  const { open } = useComposer()
  const openForDay = useCallback((date?: string) => open({ date }), [open])
  useNotifier(openForDay)
  return (
    <AppShell route={route}>
      <Alerts />
      {route === "today" && <TodayView />}
      {route === "calendar" && <CalendarView />}
      {route === "actions" && <ActionsView />}
      {route === "goals" && <GoalsView />}
      {route === "research" && <ResearchView />}
      {route === "summary" && <SummaryView />}
      {route === "projects" && <ProjectsView />}
      {route === "reminders" && <RemindersView />}
    </AppShell>
  )
}

export default function App() {
  useThemeClass()
  return (
    <TooltipProvider delayDuration={300}>
      <ComposerProvider>
        <Views />
      </ComposerProvider>
      <Toaster position="bottom-center" richColors closeButton offset={{ bottom: 88 }} mobileOffset={{ bottom: 88 }} />
    </TooltipProvider>
  )
}
