import { useCallback, useEffect, useRef, useState } from 'react'
import { useEscapeKey } from '../hooks/useEscapeKey.js'
import { useCollections } from '../state/useCollections.js'
import {
  clearImageCache,
  collectImageUrls,
  downloadImages,
  formatBytes,
  getCachedUrls,
  getStorageUsage,
  isImageCacheSupported,
  requestPersistentStorage,
} from '../utils/imageCache.js'

// Modal that shows how many card images are saved for offline use, and
// lets you download the missing ones or clear the cache.
export default function OfflineDialog({ onClose }) {
  const { state } = useCollections()
  const supported = isImageCacheSupported()
  const [status, setStatus] = useState(null) // { cached, total, usage }
  const [progress, setProgress] = useState(null) // { done, failed, total } while downloading
  const [result, setResult] = useState(null)
  const abortRef = useRef(null)

  const close = useCallback(() => {
    abortRef.current?.abort()
    onClose()
  }, [onClose])
  useEscapeKey(close)

  // Bumped after a download or clear to count the saved images again.
  const [checkCount, setCheckCount] = useState(0)
  const refresh = () => setCheckCount((n) => n + 1)

  useEffect(() => {
    if (!supported) return
    let cancelled = false
    loadStatus(state.collections).then((s) => {
      if (!cancelled) setStatus(s)
    })
    return () => {
      cancelled = true
    }
  }, [state.collections, supported, checkCount])

  // Stop a running download if the dialog goes away.
  useEffect(() => () => abortRef.current?.abort(), [])

  async function handleDownload() {
    setResult(null)
    await requestPersistentStorage()
    const cachedUrls = await getCachedUrls()
    const missing = collectImageUrls(state.collections).filter((u) => !cachedUrls.has(u))
    const controller = new AbortController()
    abortRef.current = controller
    setProgress({ done: 0, failed: 0, total: missing.length })
    const { done, failed } = await downloadImages(missing, { signal: controller.signal, onProgress: setProgress })
    abortRef.current = null
    if (controller.signal.aborted) {
      setResult({ kind: 'info', text: 'Download stopped.' })
    } else if (failed > 0) {
      setResult({
        kind: 'warning',
        text: `${plural(failed, 'image')} could not be downloaded. Check your connection and try again.`,
      })
    } else {
      setResult({ kind: 'success', text: `Downloaded ${plural(done, 'image')}.` })
    }
    setProgress(null)
    refresh()
  }

  async function handleClear() {
    await clearImageCache()
    setResult({ kind: 'info', text: 'Image cache cleared.' })
    refresh()
  }

  const downloading = progress != null
  const allCached = status && status.cached === status.total

  return (
    <dialog className="modal modal-open" aria-labelledby="offline-title" open>
      <div className="modal-box flex flex-col gap-4">
        <h3 id="offline-title" className="text-lg font-bold">
          Offline images
        </h3>

        {!supported ? (
          <p>This browser can’t save images for offline use.</p>
        ) : (
          <>
            <p className="text-sm">
              Card images are saved in your browser the first time they show, so they load instantly next time and
              work without internet. Download them all to be ready offline.
            </p>

            <div role="status" className="rounded-box bg-base-200 p-3 text-sm">
              {status ? (
                <>
                  <p>
                    <strong>{status.cached}</strong> of <strong>{status.total}</strong> card images in your
                    collections are saved.
                  </p>
                  {status.usage != null && (
                    <p className="text-base-content/70">This site uses about {formatBytes(status.usage)}.</p>
                  )}
                </>
              ) : (
                <p>Checking…</p>
              )}
            </div>

            {downloading && (
              <div className="flex flex-col gap-1">
                <progress
                  className="progress progress-primary w-full"
                  value={progress.done}
                  max={progress.total || 1}
                  aria-label="Download progress"
                />
                <span className="text-sm">
                  {progress.done} of {progress.total}
                  {progress.failed > 0 && ` (${progress.failed} failed)`}
                </span>
              </div>
            )}

            {result && <div className={`alert alert-soft text-sm ${ALERT_CLASS[result.kind]}`}>{result.text}</div>}
          </>
        )}

        <div className="modal-action mt-0 flex-wrap">
          {supported && !downloading && (
            <button type="button" className="btn btn-ghost text-error" onClick={handleClear} disabled={!status}>
              Clear image cache
            </button>
          )}
          {downloading ? (
            <button type="button" className="btn" onClick={() => abortRef.current?.abort()}>
              Stop
            </button>
          ) : (
            supported && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleDownload}
                disabled={!status || allCached}
              >
                {allCached ? 'All images saved' : 'Download all images'}
              </button>
            )
          )}
          <button type="button" className="btn btn-ghost" onClick={close}>
            Close
          </button>
        </div>
      </div>
      <button type="button" className="modal-backdrop" onClick={close} aria-label="Close" />
    </dialog>
  )
}

async function loadStatus(collections) {
  const urls = collectImageUrls(collections)
  const cachedUrls = await getCachedUrls()
  const usage = await getStorageUsage()
  return { cached: urls.filter((u) => cachedUrls.has(u)).length, total: urls.length, usage }
}

// Full class names so Tailwind finds them.
const ALERT_CLASS = { info: 'alert-info', success: 'alert-success', warning: 'alert-warning' }

function plural(n, word) {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}
