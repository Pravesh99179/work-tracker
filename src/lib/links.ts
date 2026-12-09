import type { Link } from "./types"

/**
 * Links on notes and calls (docs, tickets, designs, recordings). Free and on the device:
 * the kind and a short label come from the URL itself, nothing is fetched.
 */

export type LinkKind = "ticket" | "pr" | "doc" | "sheet" | "slides" | "design" | "video" | "chat" | "link"

/** "jira.acme.com/browse/PROJ-1" -> "https://jira.acme.com/browse/PROJ-1". Returns "" for anything that isn't a web link. */
export function normalizeUrl(raw: string): string {
  let s = raw.trim()
  if (!s) return ""
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) {
    if (!/^[\w-]+(\.[\w-]+)+(:\d+)?([/?#]|$)/.test(s)) return ""
    s = `https://${s}`
  }
  try {
    const u = new URL(s)
    // Only web links are ever rendered as <a href>, so a pasted "javascript:" can't run.
    return u.protocol === "http:" || u.protocol === "https:" ? u.href : ""
  } catch {
    return ""
  }
}

const words = (slug: string) =>
  decodeURIComponent(slug)
    .replace(/[-_+]+/g, " ")
    .replace(/\s+[0-9a-f]{16,}$/i, "") // Notion page id
    .trim()
const short = (s: string, n = 40) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s)

export interface LinkInfo {
  url: string
  kind: LinkKind
  /** The label you gave, or one worked out from the URL. */
  label: string
  /** The label worked out from the URL (used as a placeholder). */
  auto: string
  host: string
}

/** Kind and a readable label for a link, from its URL: "PROJ-123", "web #42", "Pricing page", "Google Doc"... */
export function linkInfo(link: Link): LinkInfo | null {
  const url = normalizeUrl(link.url)
  if (!url) return null
  const u = new URL(url)
  const host = u.hostname.replace(/^www\./, "")
  const path = u.pathname.split("/").filter(Boolean)
  let kind: LinkKind = "link"
  let auto = ""

  const jira = u.pathname.match(/\/browse\/([A-Z][A-Z0-9]+-\d+)/) ?? u.search.match(/selectedIssue=([A-Z][A-Z0-9]+-\d+)/)
  if (jira) [kind, auto] = ["ticket", jira[1]]
  else if (host === "linear.app" && path[1] === "issue" && path[2]) [kind, auto] = ["ticket", path[2].toUpperCase()]
  else if (/(^|\.)(github\.com|gitlab\.com)$/.test(host) && path.length >= 4) {
    const i = path.findIndex((p) => /^(issues|pull|pulls|merge_requests)$/.test(p))
    if (i > 0 && path[i + 1]) [kind, auto] = [/pull|merge/.test(path[i]) ? "pr" : "ticket", `${path[1]} #${path[i + 1]}`]
    else auto = `${path[0]}/${path[1]}`
  } else if (host === "docs.google.com") {
    kind = path[0] === "spreadsheets" ? "sheet" : path[0] === "presentation" ? "slides" : "doc"
    auto = path[0] === "spreadsheets" ? "Google Sheet" : path[0] === "presentation" ? "Google Slides" : path[0] === "forms" ? "Google Form" : "Google Doc"
  } else if (host === "drive.google.com") [kind, auto] = ["doc", "Drive file"]
  else if (/(^|\.)notion\.(so|site)$/.test(host)) [kind, auto] = ["doc", path.length ? words(path.at(-1)!) || "Notion page" : "Notion"]
  else if (/atlassian\.net$|confluence/.test(host) && u.pathname.includes("/wiki")) {
    const i = path.indexOf("pages")
    ;[kind, auto] = ["doc", i >= 0 && path[i + 2] ? words(path[i + 2]) : "Confluence page"]
  } else if (/(^|\.)figma\.com$/.test(host)) [kind, auto] = ["design", path[2] ? words(path[2]) : "Figma"]
  else if (/(^|\.)(loom\.com|youtube\.com|youtu\.be|vimeo\.com)$/.test(host) || (host.endsWith("zoom.us") && path[0] === "rec")) [kind, auto] = ["video", host.startsWith("loom") ? "Loom" : host.includes("zoom") ? "Zoom recording" : "Video"]
  else if (/(^|\.)slack\.com$/.test(host)) [kind, auto] = ["chat", "Slack thread"]
  else if (/(^|\.)(dropbox\.com|box\.com|sharepoint\.com|onedrive\.live\.com)$/.test(host) || /\.(pdf|docx?|pptx?|xlsx?)$/i.test(u.pathname)) [kind, auto] = ["doc", path.length ? words(path.at(-1)!.replace(/\.\w+$/, "")) : host]

  if (!auto) auto = path.length ? `${host}/${short(words(path.at(-1)!), 24)}` : host
  return { url, kind, label: short(link.label.trim() || auto), auto: short(auto), host }
}

/** Clean a list from the editor: web links only, no duplicates, labels trimmed. */
export function cleanLinks(list: Link[]): Link[] | undefined {
  const seen = new Set<string>()
  const out: Link[] = []
  for (const l of list) {
    const url = normalizeUrl(l.url)
    if (!url || seen.has(url)) continue
    seen.add(url)
    out.push({ url, label: l.label.trim() })
  }
  return out.length ? out : undefined
}

/** "PROJ-123 https://…, Spec https://…" for plain-text reports. */
export const linksText = (links?: Link[]) =>
  (links ?? [])
    .map(linkInfo)
    .filter((l) => l !== null)
    .map((l) => (l.label === l.url ? l.url : `${l.label} ${l.url}`))
    .join(", ")

/** URLs inside pasted text (one or many). */
export const urlsIn = (text: string) => (text.match(/(?:https?:\/\/|www\.)[^\s<>"')\]]+/gi) ?? []).map((u) => u.replace(/[.,;:]+$/, ""))
