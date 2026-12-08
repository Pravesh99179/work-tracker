import { useRef } from "react"
import { Download, Upload } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { today } from "@/lib/dates"
import { exportJSON, importJSON, updateSettings, useStore } from "@/lib/store"
import type { Settings } from "@/lib/types"

export function SettingsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const settings = useStore((s) => s.settings)
  const file = useRef<HTMLInputElement>(null)

  const download = () => {
    const url = URL.createObjectURL(new Blob([exportJSON()], { type: "application/json" }))
    const a = document.createElement("a")
    a.href = url
    a.download = `work-tracker-backup-${today()}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-3xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Settings</DialogTitle>
          <DialogDescription>Your data is stored in this browser. Export a backup to move it to another device.</DialogDescription>
        </DialogHeader>
        <div className="space-y-5">
          <div className="space-y-2">
            <Label>Theme</Label>
            <ToggleGroup type="single" variant="outline" value={settings.theme} onValueChange={(v) => v && updateSettings({ theme: v as Settings["theme"] })} className="w-full">
              <ToggleGroupItem value="system" className="flex-1">System</ToggleGroupItem>
              <ToggleGroupItem value="light" className="flex-1">Light</ToggleGroupItem>
              <ToggleGroupItem value="dark" className="flex-1">Dark</ToggleGroupItem>
            </ToggleGroup>
          </div>
          <div className="space-y-2">
            <Label>Quarters start in</Label>
            <ToggleGroup type="single" variant="outline" value={String(settings.quarterStartMonth)} onValueChange={(v) => v && updateSettings({ quarterStartMonth: Number(v) })} className="w-full">
              <ToggleGroupItem value="0" className="flex-1">January</ToggleGroupItem>
              <ToggleGroupItem value="3" className="flex-1">April (FY)</ToggleGroupItem>
            </ToggleGroup>
          </div>
          <Separator />
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="flex-1 rounded-full" onClick={download}>
              <Download /> Export backup
            </Button>
            <Button variant="outline" className="flex-1 rounded-full" onClick={() => file.current?.click()}>
              <Upload /> Import backup
            </Button>
            <input
              ref={file}
              type="file"
              accept="application/json"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0]
                if (!f) return
                try {
                  importJSON(await f.text())
                  toast.success("Backup imported")
                } catch (err) {
                  toast.error((err as Error).message || "Could not read that file")
                }
                e.target.value = ""
              }}
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
