import { useEffect, useMemo, useState } from 'react'
import { useCollections } from '../state/useCollections.js'
import CardDetail from './CardDetail.jsx'
import CardTile from './CardTile.jsx'

function matchesFilter(entry, text) {
  const { card } = entry
  return [card.name, card.setName, card.set, entry.note].some((value) => value?.toLowerCase().includes(text))
}

// Keyed by collection id so filter and open card reset when switching collections.
export default function CollectionView() {
  const { activeCollection } = useCollections()
  return <CollectionContent key={activeCollection.id} />
}

function CollectionContent() {
  const { dispatch, activeCollection } = useCollections()
  const { entries } = activeCollection
  const [filter, setFilter] = useState('')
  const [openEntryId, setOpenEntryId] = useState(null)
  const [removed, setRemoved] = useState(null) // { entry, index, collectionId } for "Undo"

  const filterText = filter.trim().toLowerCase()
  const visible = useMemo(
    () => (filterText ? entries.filter((e) => matchesFilter(e, filterText)) : entries),
    [entries, filterText],
  )

  // Hide the "Undo" message after a few seconds.
  useEffect(() => {
    if (!removed) return
    const id = setTimeout(() => setRemoved(null), 6000)
    return () => clearTimeout(id)
  }, [removed])

  function remove(entry) {
    const index = entries.findIndex((e) => e.id === entry.id)
    dispatch({ type: 'entry/remove', collectionId: activeCollection.id, entryId: entry.id })
    setRemoved({ entry, index, collectionId: activeCollection.id })
    setOpenEntryId(null)
  }

  function undoRemove() {
    dispatch({ type: 'entry/restore', ...removed })
    setRemoved(null)
  }

  return (
    <section className="card bg-base-100 shadow-sm" aria-labelledby="collection-heading">
      <div className="card-body gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-3">
            <h2 id="collection-heading" className="card-title">
              {activeCollection.name}
            </h2>
            <span className="text-sm text-base-content/60">
              {filterText ? `${visible.length} of ${entries.length}` : entries.length}{' '}
              {entries.length === 1 ? 'card' : 'cards'}
            </span>
          </div>
          {entries.length > 0 && (
            <label className="input input-sm w-full sm:w-64">
              <svg className="h-3.5 w-3.5 opacity-50" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M3 5h18M6 12h12M10 19h4" />
              </svg>
              <input
                type="search"
                className="grow"
                placeholder="Filter by name, set or note"
                aria-label="Filter collection"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
            </label>
          )}
        </div>

        {entries.length === 0 ? (
          <div className="rounded-box border border-dashed border-base-300 p-10 text-center">
            <p className="font-medium">This collection is empty.</p>
            <p className="text-sm text-base-content/60">Search for a card and choose a printing to add it.</p>
          </div>
        ) : visible.length === 0 ? (
          <p className="py-6 text-center text-sm text-base-content/60">No cards match “{filter.trim()}”.</p>
        ) : (
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {visible.map((entry) => (
              <li key={entry.id}>
                <CardTile entry={entry} onOpen={() => setOpenEntryId(entry.id)} onRemove={() => remove(entry)} />
              </li>
            ))}
          </ul>
        )}
      </div>

      {openEntryId && (
        <CardDetail
          entryId={openEntryId}
          onClose={() => setOpenEntryId(null)}
          onRemove={() => remove(entries.find((e) => e.id === openEntryId))}
        />
      )}

      {removed && (
        <div className="toast toast-end z-[1000]">
          <div role="status" className="alert">
            <span>Removed {removed.entry.card.name}</span>
            <button type="button" className="btn btn-sm btn-primary" onClick={undoRemove}>
              Undo
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
