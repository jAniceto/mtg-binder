import { useEscapeKey } from '../hooks/useEscapeKey.js'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { fetchSearchPage, getCard, searchPrints } from '../api/scryfall.js'
import { useCollections } from '../state/useCollections.js'
import { getImage } from '../utils/cardImage.js'
import { toCardSnapshot } from '../utils/cardSnapshot.js'

// Modal that lists every English printing of a card.
// Add mode (from search): clicking a printing adds it to the active
// collection, and the picker stays open for more.
// Change mode (onChoose given, from the card detail): `card` is the saved
// snapshot, `currentId` its Scryfall id; clicking a printing calls onChoose.
export default function PrintingPicker({ card, currentId, onChoose, onClose }) {
  const changing = Boolean(onChoose)
  useEscapeKey(onClose)
  const { dispatch, activeCollection } = useCollections()
  const [prints, setPrints] = useState({ status: 'loading', cards: [], nextPage: null, error: null })
  const [loadingMore, setLoadingMore] = useState(false)
  const [lastAdded, setLastAdded] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    // A saved snapshot has no oracle id, so look up the current printing first.
    const source = card.oracle_id || card.prints_search_uri ? Promise.resolve(card) : getCard(currentId, { signal })
    source
      .then((full) => searchPrints(full, { signal }))
      .then((page) => setPrints({ status: 'done', cards: page.cards, nextPage: page.nextPage, error: null }))
      .catch((err) => {
        if (err.name === 'AbortError') return
        setPrints({ status: 'error', cards: [], nextPage: null, error: err.message })
      })
    return () => controller.abort()
  }, [card, currentId])

  // Hide the "Added" message after a few seconds.
  useEffect(() => {
    if (!lastAdded) return
    const id = setTimeout(() => setLastAdded(null), 2500)
    return () => clearTimeout(id)
  }, [lastAdded])

  async function loadMore() {
    setLoadingMore(true)
    try {
      const page = await fetchSearchPage(prints.nextPage)
      setPrints((prev) => ({ ...prev, cards: [...prev.cards, ...page.cards], nextPage: page.nextPage }))
    } catch (err) {
      setPrints((prev) => ({ ...prev, error: err.message }))
    } finally {
      setLoadingMore(false)
    }
  }

  function add(printing) {
    dispatch({
      type: 'entry/add',
      collectionId: activeCollection.id,
      scryfallId: printing.id,
      card: toCardSnapshot(printing),
    })
    setLastAdded({ key: Date.now(), label: `${printing.set.toUpperCase()} #${printing.collector_number}` })
  }

  return (
    <dialog className="modal modal-open" aria-labelledby="picker-title" open>
      <div className="modal-box flex max-h-[90vh] w-11/12 max-w-5xl flex-col gap-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 id="picker-title" className="text-lg font-bold">
              {changing ? 'Change printing of' : 'Choose a printing of'} {card.name}
            </h3>
            <p className="text-sm text-base-content/60">
              {changing ? (
                'Click a printing to use it instead. The card keeps its place and note.'
              ) : (
                <>
                  Click a printing to add it to <strong>{activeCollection.name}</strong>.
                </>
              )}
            </p>
          </div>
          <button type="button" className="btn btn-sm btn-circle btn-ghost" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        {prints.status === 'loading' && (
          <div className="flex justify-center p-10">
            <span className="loading loading-spinner loading-lg" aria-label="Loading printings" />
          </div>
        )}
        {prints.error && (
          <div role="alert" className="alert alert-error alert-soft text-sm">
            {prints.error}
          </div>
        )}
        {prints.status === 'done' && prints.cards.length === 0 && (
          <p className="text-sm text-base-content/60">No English printings found.</p>
        )}

        {prints.cards.length > 0 && (
          <ul className="grid grid-cols-2 gap-3 overflow-y-auto p-1 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {prints.cards.map((p) => {
              const isCurrent = changing && p.id === currentId
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    className={`relative flex w-full flex-col items-center gap-1 rounded-box p-2 text-center hover:bg-base-200 focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-default ${isCurrent ? 'bg-base-200 ring-2 ring-primary' : ''}`}
                    onClick={() => (changing ? onChoose(p) : add(p))}
                    disabled={isCurrent}
                    aria-current={isCurrent || undefined}
                    title={
                      isCurrent
                        ? 'Current printing'
                        : `${changing ? 'Use' : 'Add'} ${p.set_name} #${p.collector_number}`
                    }
                  >
                    {isCurrent && (
                      <span className="badge badge-primary badge-sm absolute left-3 top-3 z-10">Current</span>
                    )}
                    {getImage(p, 'normal') ? (
                      <img
                        src={getImage(p, 'normal')}
                        alt={`${p.name}, ${p.set_name}`}
                        loading="lazy"
                        className="aspect-[488/680] w-full rounded-lg"
                      />
                    ) : (
                      <div className="flex aspect-[488/680] w-full items-center justify-center rounded-lg bg-base-300 text-xs">
                        No image
                      </div>
                    )}
                    <span className="w-full truncate text-sm font-medium">{p.set_name}</span>
                    <span className="text-xs text-base-content/60">
                      {p.set.toUpperCase()} #{p.collector_number} · {p.released_at?.slice(0, 4)}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}

        {prints.nextPage && (
          <button type="button" className="btn btn-outline btn-sm" onClick={loadMore} disabled={loadingMore}>
            {loadingMore ? <span className="loading loading-spinner loading-xs" /> : 'Load more printings'}
          </button>
        )}
      </div>
      <button type="button" className="modal-backdrop" onClick={onClose} aria-label="Close" />

      {/* Rendered on <body> so the modal backdrop doesn't dim it. */}
      {lastAdded &&
        createPortal(
          <div className="toast toast-end z-[1000]" key={lastAdded.key}>
            <div role="status" className="alert alert-success">
              Added {card.name} ({lastAdded.label})
            </div>
          </div>,
          document.body,
        )}
    </dialog>
  )
}
