// Helpers for the card image cache that the service worker (public/sw.js)
// fills. The page can read and fill the same cache directly, which is how
// "Download all images" works.

// Keep in sync with IMAGE_CACHE in public/sw.js.
export const IMAGE_CACHE = 'mtg-binder-images-v1'

const CONCURRENCY = 4

export function isImageCacheSupported() {
  return typeof window !== 'undefined' && 'caches' in window
}

// Every card image used by any collection, without duplicates.
export function collectImageUrls(collections) {
  const urls = new Set()
  for (const c of collections) {
    for (const e of c.entries) {
      if (e.card?.imageNormal) urls.add(e.card.imageNormal)
    }
  }
  return [...urls]
}

export async function getCachedUrls() {
  const cache = await caches.open(IMAGE_CACHE)
  const keys = await cache.keys()
  return new Set(keys.map((r) => r.url))
}

// Downloads the given image URLs into the cache, a few at a time.
// Calls onProgress({ done, failed, total }) after each one. Stops early
// when `signal` is aborted.
export async function downloadImages(urls, { onProgress, signal } = {}) {
  const cache = await caches.open(IMAGE_CACHE)
  const total = urls.length
  let next = 0
  let done = 0
  let failed = 0

  async function worker() {
    while (next < total && !signal?.aborted) {
      const url = urls[next++]
      try {
        const response = await fetch(url, { mode: 'cors', credentials: 'omit', signal })
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        await cache.put(url, response)
      } catch {
        if (signal?.aborted) return
        failed++
      }
      done++
      onProgress?.({ done, failed, total })
    }
  }

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, total) }, worker))
  return { done, failed, total }
}

export async function clearImageCache() {
  await caches.delete(IMAGE_CACHE)
}

// Asks the browser not to clear our storage when space runs low.
export async function requestPersistentStorage() {
  try {
    return (await navigator.storage?.persist?.()) ?? false
  } catch {
    return false
  }
}

// Total space this site uses (images, app files and saved collections), in bytes.
export async function getStorageUsage() {
  try {
    const estimate = await navigator.storage?.estimate?.()
    return estimate?.usage ?? null
  } catch {
    return null
  }
}

export function formatBytes(bytes) {
  if (bytes == null) return null
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  if (bytes < 1024 * 1024 * 1024) return `${Math.round(bytes / (1024 * 1024))} MB`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`
}
