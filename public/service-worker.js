const CACHE_NAME = 'krikbuzz-live-v1'
const APP_SHELL = ['/', '/favicon.svg', '/manifest.webmanifest']
const MATCH_API_PATH = /^\/api\/(?:v\d+\/)?matches(?:\/[^/]+(?:\/balls)?)?$/

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith('krikbuzz-live-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      ))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)

  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME)
    const cacheableMatchData = MATCH_API_PATH.test(url.pathname)
    const isNavigation = request.mode === 'navigate'

    if (!cacheableMatchData && !isNavigation) {
      const cachedAsset = await cache.match(request)
      if (cachedAsset) return cachedAsset
    }

    try {
      const response = await fetch(request)
      if (response.ok && (cacheableMatchData || isNavigation || request.destination)) {
        await cache.put(request, response.clone())
      }
      return response
    } catch {
      const cached = await cache.match(request)
      if (cached) {
        const headers = new Headers(cached.headers)
        headers.set('X-Offline-Cache', 'hit')
        return new Response(cached.body, {
          status: cached.status,
          statusText: cached.statusText,
          headers,
        })
      }
      if (isNavigation) {
        const shell = await cache.match('/')
        if (shell) return shell
      }
      return Response.error()
    }
  })())
})
