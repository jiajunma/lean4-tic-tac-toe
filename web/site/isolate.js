// GitHub Pages doesn't let a project set COOP/COEP. Keep the headers and
// offline shell strictly inside this demo's registration scope.
const scope = self.registration.scope
const cacheName = 'tictactoe-shell-v1'
self.addEventListener('install', e => e.waitUntil(self.skipWaiting()))
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))

self.addEventListener('fetch', event => {
  const {request} = event
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return
  if (new URL(request.url).pathname.endsWith('.bin')) return // pinned and cached by loader
  event.respondWith((async () => {
    const cache = await caches.open(cacheName).catch(() => null)
    const key = request.mode === 'navigate' ? scope : request.url
    let r
    try {
      r = await fetch(request)
      if (r.ok && cache && !r.redirected) await cache.put(key, r.clone()).catch(() => {})
    } catch (err) {
      r = await cache?.match(key)
      if (!r) throw err
    }
    if (!r.ok || r.redirected) return r
    const headers = new Headers(r.headers)
    headers.set('Cross-Origin-Opener-Policy', 'same-origin')
    headers.set('Cross-Origin-Embedder-Policy', 'require-corp')
    return new Response(r.body, {status: r.status, headers})
  })())
})
