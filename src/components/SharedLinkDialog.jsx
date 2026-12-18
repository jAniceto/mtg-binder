import { useEffect, useState } from 'react'
import { lookupCards } from '../api/scryfall.js'
import { useEscapeKey } from '../hooks/useEscapeKey.js'
import { SORT_OPTIONS, createCollection, newEntry } from '../state/reducer.js'
import { useCollections } from '../state/useCollections.js'
import { toCardSnapshot } from '../utils/cardSnapshot.js'
import { clearShareFromLocation, decodeShare, shareCodeFromLocation } from '../utils/shareLink.js'

const PREVIEW_COUNT = 8
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

// Watches the address for "#share=..." (on load, or when a link is pasted into
// an open tab) and shows the dialog that imports the shared collection.
export default function SharedLinkWatcher() {
  const [code, setCode] = useState(() => shareCodeFromLocation())

  useEffect(() => {
    const onHash = () => setCode(shareCodeFromLocation())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  if (!code) return null
  return (
    <SharedLinkDialog
      key={code}
      code={code}
      onClose={() => {
        clearShareFromLocation()
        setCode(null)
      }}
    />
  )
}

function SharedLinkDialog({ code, onClose }) {
  useEscapeKey(onClose)
  const { state, dispatch } = useCollections()
  const [status, setStatus] = useState({ step: 'reading' }) // reading | loading | ready | error
  const [name, setName] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    ;(async () => {
      try {
        const shared = await decodeShare(code)
        setName(shared.name)
        setStatus({ step: 'loading', shared, done: 0 })

        // Look each printing up once, then rebuild the list in order.
        const unique = []
        const seen = new Set()
        for (const c of shared.cards) {
          const key = `${c.set}:${c.collectorNumber.toLowerCase()}`
          if (!seen.has(key)) {
            seen.add(key)
            unique.push({ name: '', set: c.set, collectorNumber: c.collectorNumber, key })
          }
        }
        const { found, missing } = await lookupCards(unique, {
          signal: controller.signal,
          onProgress: (done) => setStatus((s) => ({ ...s, done: Math.min(done, unique.length), total: unique.length })),
        })
        const byKey = new Map(found.map(({ item, card }) => [item.key, card]))
        const entries = []
        for (const c of shared.cards) {
          const card = byKey.get(`${c.set}:${c.collectorNumber.toLowerCase()}`)
          if (card) entries.push({ ...newEntry({ scryfallId: card.id, card: toCardSnapshot(card) }), note: c.note })
        }
        setStatus({ step: 'ready', shared, entries, missing })
      } catch (err) {
        if (err.name === 'AbortError') return
        setStatus({ step: 'error', message: err.message || 'This share link could not be opened.' })
      }
    })()
    return () => controller.abort()
  }, [code])

  function handleAdd() {
    const { shared, entries } = status
    const taken = new Set(state.collections.map((c) => c.name.toLowerCase()))
    let finalName = name.trim() || shared.name
    if (taken.has(finalName.toLowerCase())) finalName = `${finalName} (shared)`
    const collection = {
      ...createCollection(finalName),
      sortBy: SORT_OPTIONS.includes(shared.sortBy) ? shared.sortBy : 'custom',
      entries,
    }
    dispatch({ type: 'state/import', collections: [collection], mode: 'merge' })
    dispatch({ type: 'collection/select', collectionId: collection.id })
    onClose()
  }

  const { step } = status
  const total = status.shared?.cards.length ?? 0

  return (
    <dialog className="modal modal-open" aria-labelledby="shared-title" open>
      <div className="modal-box flex max-w-xl flex-col gap-4">
        <h3 id="shared-title" className="text-lg font-bold">
          Shared collection
        </h3>

        {step === 'reading' && <p>Reading the link…</p>}

        {step === 'loading' && (
          <div className="flex flex-col gap-2">
            <p>
              Loading {plural(total, 'card')} of “{status.shared.name}” from Scryfall…
            </p>
            <progress className="progress progress-primary w-full" value={status.done ?? 0} max={status.total ?? 1} />
          </div>
        )}

        {step === 'error' && (
          <div role="alert" className="alert alert-error alert-soft text-sm">
            {status.message}
          </div>
        )}

        {step === 'ready' && (
          <>
            <p className="text-sm text-base-content/70">
              Someone shared {plural(total, 'card')} with you, in their own order. Add them as a new collection?
            </p>

            <label className="flex flex-col gap-1">
              <span className="text-sm font-medium">Collection name</span>
              <input
                type="text"
                className="input input-sm w-full"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={100}
              />
            </label>

            {status.entries.length > 0 && (
              <div className="flex gap-1 overflow-hidden" aria-label="First cards">
                {status.entries.slice(0, PREVIEW_COUNT).map((e) =>
                  e.card.imageSmall ? (
                    <img key={e.id} src={e.card.imageSmall} alt={e.card.name} title={e.card.name} className="w-14 rounded" />
                  ) : (
                    <span key={e.id} className="badge badge-sm">
                      {e.card.name}
                    </span>
                  ),
                )}
                {status.entries.length > PREVIEW_COUNT && (
                  <span className="self-center px-1 text-sm text-base-content/60">
                    +{status.entries.length - PREVIEW_COUNT}
                  </span>
                )}
              </div>
            )}

            {status.missing.length > 0 && (
              <div role="alert" className="alert alert-warning alert-soft text-sm">
                <span>
                  {plural(status.missing.length, 'printing')} couldn't be found on Scryfall and will be left out:{' '}
                  {status.missing
                    .slice(0, 10)
                    .map((m) => `${m.set.toUpperCase()} ${m.collectorNumber}`)
                    .join(', ')}
                  {status.missing.length > 10 ? '…' : ''}
                </span>
              </div>
            )}
          </>
        )}

        <div className="modal-action mt-0">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            {step === 'error' ? 'Close' : 'Cancel'}
          </button>
          {step !== 'error' && (
            <button
              type="button"
              className="btn btn-primary"
              disabled={step !== 'ready' || status.entries.length === 0}
              onClick={handleAdd}
            >
              Add collection
            </button>
          )}
        </div>
      </div>
      <button type="button" className="modal-backdrop" onClick={onClose} aria-label="Close" />
    </dialog>
  )
}
