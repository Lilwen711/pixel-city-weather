const CACHE_NAME = "pixel-weather-static-v1"
const BASE_PATH = new URL("./", self.location.href).pathname
const INDEX_PATH = `${BASE_PATH}index.html`
const ASSETS_PREFIX = `${BASE_PATH}assets/`
const API_PREFIX = `${BASE_PATH}api/`
const CORE_PATHS = [
  BASE_PATH,
  INDEX_PATH,
  `${BASE_PATH}manifest.webmanifest`,
  `${BASE_PATH}favicon.png`,
  `${BASE_PATH}icon-256.png`,
  `${BASE_PATH}icon-512.png`,
]

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_PATHS))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener("fetch", (event) => {
  const req = event.request
  if (req.method !== "GET") return
  const url = new URL(req.url)

  // 仅缓存同源静态资源，绝不拦截或缓存第三方天气/定位接口及 /api/ 反代接口
  if (
    url.origin !== self.location.origin ||
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith(API_PREFIX)
  ) {
    return
  }

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(INDEX_PATH, copy))
          }
          return res
        })
        .catch(() => caches.match(INDEX_PATH)),
    )
    return
  }

  if (url.pathname.startsWith(ASSETS_PREFIX) || CORE_PATHS.includes(url.pathname)) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached
        return fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy))
          }
          return res
        })
      }),
    )
  }
})
