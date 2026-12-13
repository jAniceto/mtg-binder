// Service worker: keeps card images and the app itself in the browser's
// cache so collections load fast and work offline.
//
// - Card images and set symbols (Scryfall's image servers): cache first.
//   Once an image is saved it is never downloaded again.
// - The app (index.html, JS, CSS): network first, cache as fallback, so you
//   always get the newest version when online and the last one offline.
// - Everything else (the Scryfall API) goes straight to the network.
//
// Only registered in the built app (see src/main.jsx), not in `npm run dev`.

// Keep in sync with IMAGE_CACHE in src/utils/imageCache.js.
const IMAGE_CACHE = 'mtg-binder-images-v1'
const APP_CACHE = 'mtg-binder-app-v1'
const KEEP = [IMAGE_CACHE, APP_CACHE]

const IMAGE_HOSTS = ['cards.scryfall.io', 'svgs.scryfall.io']

// The folder the app lives in, e.g. "https://user.github.io/mtg-binder/".
const SCOPE = self.registration.scope

self.addEventListener('install', (event) => {
  event.waitUntil(precacheApp().catch(() => {}))
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys()
      await Promise.all(
        names.filter((n) => n.startsWith('mtg-binder-') && !KEEP.includes(n)).map((n) => caches.delete(n)),
      )
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)

  if (IMAGE_HOSTS.includes(url.hostname)) {
    event.respondWith(imageCacheFirst(request))
  } else if (url.origin === self.location.origin && request.url.startsWith(SCOPE)) {
    event.respondWith(appNetworkFirst(request))
  }
})

// Saves index.html and the JS/CSS it links to, so the app opens offline
// even if the first visit loaded those files before this worker was running.
async function precacheApp() {
  const cache = await caches.open(APP_CACHE)
  const response = await fetch(SCOPE, { cache: 'no-cache' })
  if (!response.ok) return
  await cache.put(SCOPE, response.clone())
  const html = await response.text()
  const urls = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
    .map((m) => new URL(m[1], SCOPE).href)
    .filter((u) => u.startsWith(SCOPE))
  await Promise.all(urls.map((u) => cache.add(u).catch(() => {})))
}

async function imageCacheFirst(request) {
  const cache = await caches.open(IMAGE_CACHE)
  const cached = await cache.match(request.url)
  if (cached) return cached

  // Ask for a CORS response so the browser knows its real size. Opaque
  // (no-cors) responses are counted as several MB each against the quota,
  // so those are shown but not saved.
  try {
    const response = await fetch(request.url, { mode: 'cors', credentials: 'omit' })
    if (response.ok) await cache.put(request.url, response.clone())
    return response
  } catch {
    return fetch(request)
  }
}

async function appNetworkFirst(request) {
  const cache = await caches.open(APP_CACHE)
  try {
    const response = await fetch(request)
    if (response.ok) {
      // Opening the app at any path gives index.html, so store pages under one key.
      await cache.put(request.mode === 'navigate' ? SCOPE : request, response.clone())
    }
    return response
  } catch (err) {
    const cached = await cache.match(request.mode === 'navigate' ? SCOPE : request, { ignoreSearch: true })
    if (cached) return cached
    throw err
  }
}
