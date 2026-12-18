import { useEffect, useState } from 'react'
import { useEscapeKey } from '../hooks/useEscapeKey.js'
import { entriesToText } from '../utils/bulkEdit.js'
import { buildShareUrl } from '../utils/shareLink.js'

// Links longer than this may be cut off by some chat and mail apps.
const LONG_LINK = 8000

const isLocalHost = () => ['localhost', '127.0.0.1', '[::1]', ''].includes(window.location.hostname)

// Modal with a share link for one collection, plus a plain text list as a fallback.
export default function ShareDialog({ collection, onClose }) {
  useEscapeKey(onClose)
  const hasNotes = collection.entries.some((e) => e.note?.trim())
  const [includeNotes, setIncludeNotes] = useState(true)
  const [url, setUrl] = useState('')
  const [copied, setCopied] = useState(null) // 'link' | 'text' | null
  const [error, setError] = useState(null)

  useEffect(() => {
    let cancelled = false
    buildShareUrl(collection, { includeNotes })
      .then((u) => !cancelled && setUrl(u))
      .catch(() => !cancelled && setError("This browser can't make share links. Try an up-to-date Chrome, Firefox, Edge or Safari."))
    return () => {
      cancelled = true
    }
  }, [collection, includeNotes])

  useEffect(() => {
    if (!copied) return
    const id = setTimeout(() => setCopied(null), 2000)
    return () => clearTimeout(id)
  }, [copied])

  async function copy(text, what) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(what)
    } catch {
      setError("Couldn't copy. Select the text and copy it by hand.")
    }
  }

  const count = collection.entries.length
  const empty = count === 0

  return (
    <dialog className="modal modal-open" aria-labelledby="share-title" open>
      <div className="modal-box flex max-w-xl flex-col gap-4">
        <h3 id="share-title" className="text-lg font-bold">
          Share “{collection.name}”
        </h3>

        {empty ? (
          <p>This collection has no cards yet.</p>
        ) : (
          <>
            <p className="text-sm text-base-content/70">
              Anyone who opens this link sees the {count} {count === 1 ? 'card' : 'cards'} in your custom order and can
              add them as a new collection. Everything is inside the link: nothing is uploaded.
            </p>

            <div className="flex gap-2">
              <input
                type="text"
                readOnly
                className="input input-sm flex-1 font-mono text-xs"
                aria-label="Share link"
                value={url}
                onFocus={(e) => e.target.select()}
              />
              <button type="button" className="btn btn-sm btn-primary" disabled={!url} onClick={() => copy(url, 'link')}>
                {copied === 'link' ? 'Copied!' : 'Copy link'}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-base-content/60">
              <span>{url ? `${url.length.toLocaleString()} characters` : 'Making link…'}</span>
              {hasNotes && (
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    className="checkbox checkbox-xs"
                    checked={includeNotes}
                    onChange={(e) => setIncludeNotes(e.target.checked)}
                  />
                  Include notes
                </label>
              )}
            </div>

            {url.length > LONG_LINK && (
              <div role="alert" className="alert alert-warning alert-soft text-sm">
                This link is long, so some chat or mail apps may cut it off. If it doesn't open, send the text list below,
                or an export file (Import / Export menu).
              </div>
            )}
            {isLocalHost() && (
              <div role="note" className="alert alert-info alert-soft text-sm">
                You're running the app on this computer, so the link only opens here. Once the app is online (for example
                on GitHub Pages), share it from there.
              </div>
            )}

            <div className="divider my-0 text-xs">or</div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-base-content/70">
                Copy as a text list, one card per line. It can be pasted into Bulk edit, Moxfield or Archidekt.
              </p>
              <button type="button" className="btn btn-sm btn-outline" onClick={() => copy(entriesToText(collection.entries), 'text')}>
                {copied === 'text' ? 'Copied!' : 'Copy text list'}
              </button>
            </div>
          </>
        )}

        {error && (
          <div role="alert" className="alert alert-error alert-soft text-sm">
            {error}
          </div>
        )}

        <div className="modal-action mt-0">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
      <button type="button" className="modal-backdrop" onClick={onClose} aria-label="Close" />
    </dialog>
  )
}
