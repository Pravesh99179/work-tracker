// Work Tracker service worker: lets the installed app open offline.
// - Pages: network first, fall back to the cached app shell.
// - Hashed build files (/assets/): cache first (their names change on every build).
// - Other same-origin files (icons, manifest): serve cached, refresh in the background.
// Cross-origin requests (Supabase, fonts) are never touched.
const CACHE = "work-tracker-v1"
const SHELL = "./"

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll([SHELL, "./manifest.webmanifest", "./favicon.svg"])))
  self.skipWaiting()
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  )
})

self.addEventListener("fetch", (event) => {
  const req = event.request
  const url = new URL(req.url)
  if (req.method !== "GET" || url.origin !== self.location.origin) return

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone()
            void caches.open(CACHE).then((c) => c.put(SHELL, copy))
          }
          return res
        })
        .catch(() => caches.match(SHELL).then((r) => r || Response.error())),
    )
    return
  }

  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(req)
      if (cached && url.pathname.includes("/assets/")) return cached
      const network = fetch(req)
        .then((res) => {
          if (res.ok) void cache.put(req, res.clone())
          return res
        })
        .catch(() => cached || Response.error())
      return cached || network
    }),
  )
})
