import { useRef, useState } from "react"
import { Cloud, CloudOff, Download, KeyRound, LogOut, RefreshCw, Upload } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { today } from "@/lib/dates"
import { exportJSON, importJSON, updateSettings, useStore } from "@/lib/store"
import { sendMagicLink, setPassword, signInWithPassword, signOut, syncConfigured, syncNow, useSyncStatus, verifyCode } from "@/lib/sync"
import type { Settings } from "@/lib/types"

function PasswordForm({ onDone }: { onDone: () => void }) {
  const [password, setPw] = useState("")
  const [saving, setSaving] = useState(false)
  return (
    <form
      className="flex gap-2"
      onSubmit={async (e) => {
        e.preventDefault()
        setSaving(true)
        try {
          await setPassword(password)
          toast.success("Password saved. Use it to sign in on other browsers.")
          onDone()
        } catch (err) {
          toast.error((err as Error).message || "Could not save the password")
        } finally {
          setSaving(false)
        }
      }}
    >
      <Input
        type="password"
        autoComplete="new-password"
        required
        minLength={8}
        placeholder="New password (8+ characters)"
        value={password}
        onChange={(e) => setPw(e.target.value)}
        className="rounded-full"
        autoFocus
      />
      <Button type="submit" className="rounded-full" disabled={saving}>
        {saving ? "Saving" : "Save"}
      </Button>
    </form>
  )
}

function CloudSync() {
  const status = useSyncStatus()
  const [email, setEmail] = useState("")
  const [password, setPw] = useState("")
  const [busy, setBusy] = useState(false)
  const [mode, setMode] = useState<"password" | "code">("password")
  const [sent, setSent] = useState(false)
  const [code, setCode] = useState("")
  const [settingPassword, setSettingPassword] = useState(false)

  if (!status.configured) return null

  const run = async (fn: () => Promise<void>, fallback: string) => {
    setBusy(true)
    try {
      await fn()
    } catch (err) {
      toast.error((err as Error).message || fallback)
    } finally {
      setBusy(false)
    }
  }

  if (!status.email && mode === "code" && sent) {
    return (
      <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); void run(() => verifyCode(email.trim(), code.trim()), "That code didn't work") }}>
        <Label htmlFor="sync-code">Sync across devices</Label>
        <p className="text-sm text-muted-foreground">
          Check {email} and open the sign-in link on this device, or type the code from the email. (In the app on your home screen, use the code.)
        </p>
        <div className="flex gap-2">
          <Input
            id="sync-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6,10}"
            required
            placeholder="123456"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            className="rounded-full font-mono tracking-[0.2em]"
          />
          <Button type="submit" className="rounded-full" disabled={busy}>
            {busy ? "Checking" : "Verify"}
          </Button>
        </div>
        <Button type="button" variant="link" className="h-auto p-0 text-muted-foreground" onClick={() => { setSent(false); setCode(""); setMode("password") }}>
          Back to password sign-in
        </Button>
      </form>
    )
  }

  if (!status.email && mode === "code") {
    return (
      <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); void run(async () => { await sendMagicLink(email.trim()); setSent(true) }, "Could not send the code") }}>
        <Label htmlFor="sync-email">Sync across devices</Label>
        <p className="text-sm text-muted-foreground">We'll email you a sign-in code. After that, set a password so you can skip this next time.</p>
        <div className="flex gap-2">
          <Input id="sync-email" type="email" autoComplete="username" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="rounded-full" />
          <Button type="submit" className="rounded-full" disabled={busy}>
            {busy ? "Sending" : "Email code"}
          </Button>
        </div>
        <Button type="button" variant="link" className="h-auto p-0 text-muted-foreground" onClick={() => setMode("password")}>
          Back to password sign-in
        </Button>
      </form>
    )
  }

  if (!status.email) {
    return (
      <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); void run(() => signInWithPassword(email.trim(), password), "Could not sign in") }}>
        <Label htmlFor="sync-email">Sync across devices</Label>
        <Input id="sync-email" type="email" autoComplete="username" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="rounded-full" />
        <div className="flex gap-2">
          <Input id="sync-password" type="password" autoComplete="current-password" required placeholder="Password" value={password} onChange={(e) => setPw(e.target.value)} className="rounded-full" />
          <Button type="submit" className="rounded-full" disabled={busy}>
            <Cloud /> {busy ? "Signing in" : "Sign in"}
          </Button>
        </div>
        <Button type="button" variant="link" className="h-auto p-0 text-muted-foreground" onClick={() => setMode("code")}>
          No password yet, or forgot it? Email me a code
        </Button>
      </form>
    )
  }

  const detail =
    status.phase === "syncing"
      ? "Syncing..."
      : status.phase === "offline"
        ? "Offline. Changes will sync when you reconnect."
        : status.phase === "error"
          ? `Sync failed: ${status.error}`
          : status.lastSyncedAt
            ? `Synced at ${new Date(status.lastSyncedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`
            : "Signed in"

  return (
    <div className="space-y-2">
      <Label>Sync across devices</Label>
      <div className="flex items-center gap-2 text-sm">
        {status.phase === "error" || status.phase === "offline" ? <CloudOff className="size-4 text-muted-foreground" /> : <Cloud className="size-4 text-muted-foreground" />}
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium">{status.email}</div>
          <div className="truncate text-muted-foreground">{detail}</div>
        </div>
        <Button size="icon" variant="ghost" className="rounded-full" aria-label="Sync now" onClick={() => void syncNow()} disabled={status.phase === "syncing"}>
          <RefreshCw className={status.phase === "syncing" ? "animate-spin" : undefined} />
        </Button>
        <Button size="icon" variant="ghost" className="rounded-full" aria-label="Sign out" onClick={() => void signOut()}>
          <LogOut />
        </Button>
      </div>
      {settingPassword ? (
        <PasswordForm onDone={() => setSettingPassword(false)} />
      ) : (
        <Button type="button" variant="link" className="h-auto p-0 text-muted-foreground" onClick={() => setSettingPassword(true)}>
          <KeyRound /> Set or change password
        </Button>
      )}
    </div>
  )
}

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
          <DialogDescription>
            {syncConfigured
              ? "Your data is stored in this browser. Sign in to sync it across devices, or export a backup."
              : "Your data is stored in this browser. Export a backup to move it to another device."}
          </DialogDescription>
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
          <div className="flex items-start gap-3">
            <Checkbox id="auto-tidy" checked={settings.autoTidy} onCheckedChange={(c) => updateSettings({ autoTidy: !!c })} className="mt-0.5 size-5 rounded-md" />
            <div className="space-y-0.5">
              <Label htmlFor="auto-tidy">Tidy points with Claude</Label>
              <p className="text-sm text-muted-foreground">
                {syncConfigured
                  ? "After you save, Claude rewrites your points to be clear and lists follow-ups on the Actions tab. Needs sign-in; your original wording is kept."
                  : "Needs cloud sync set up (see README)."}
              </p>
            </div>
          </div>
          <Separator />
          <CloudSync />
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
