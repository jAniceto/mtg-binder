import { useEffect, useMemo, useState } from 'react'
import { useCollections } from '../state/useCollections.js'
import BulkAddDialog from './BulkAddDialog.jsx'
import CardDetail from './CardDetail.jsx'
import CardTile from './CardTile.jsx'
import ConfirmDialog from './ConfirmDialog.jsx'
import SortableGrid, { GRID_CLASSES } from './SortableGrid.jsx'

const SORT_LABELS = { name: 'name', set: 'set and number', released: 'release date (oldest first)' }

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
  const [pendingSort, setPendingSort] = useState(null) // 'name' | 'set' | 'released'
  const [bulkOpen, setBulkOpen] = useState(false)
  const [message, setMessage] = useState(null)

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

  // Hide the "Added" message after a few seconds.
  useEffect(() => {
    if (!message) return
    const id = setTimeout(() => setMessage(null), 4000)
    return () => clearTimeout(id)
  }, [message])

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
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <button type="button" className="btn btn-sm btn-outline" onClick={() => setBulkOpen(true)}>
              Add list
            </button>
            {entries.length > 0 && (
              <>
                <select
                  className="select select-sm w-40"
                  aria-label="Sort collection"
                  value=""
                  onChange={(e) => setPendingSort(e.target.value || null)}
                >
                  <option value="">Sort by…</option>
                  <option value="name">Name</option>
                  <option value="set">Set and number</option>
                  <option value="released">Release date</option>
                </select>
                <label className="input input-sm w-full sm:w-64">
                  <svg
                    className="h-3.5 w-3.5 opacity-50"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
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
              </>
            )}
          </div>
        </div>

        {entries.length === 0 ? (
          <div className="rounded-box border border-dashed border-base-300 p-10 text-center">
            <p className="font-medium">This collection is empty.</p>
            <p className="text-sm text-base-content/60">
              Search for a card and choose a printing, or{' '}
              <button type="button" className="link link-primary" onClick={() => setBulkOpen(true)}>
                paste a list of cards
              </button>
              .
            </p>
          </div>
        ) : visible.length === 0 ? (
          <p className="py-6 text-center text-sm text-base-content/60">No cards match “{filter.trim()}”.</p>
        ) : (
          <>
            {filterText ? (
              // Dragging is off while filtering, so hidden cards can't make the order confusing.
              <ul className={GRID_CLASSES}>
                {visible.map((entry) => (
                  <li key={entry.id}>
                    <CardTile entry={entry} onOpen={() => setOpenEntryId(entry.id)} onRemove={() => remove(entry)} />
                  </li>
                ))}
              </ul>
            ) : (
              <SortableGrid
                entries={entries}
                onMove={(from, to) => dispatch({ type: 'entry/move', collectionId: activeCollection.id, from, to })}
                onOpen={(entry) => setOpenEntryId(entry.id)}
                onRemove={remove}
              />
            )}
            <p className="text-xs text-base-content/50">
              {filterText ? 'Clear the filter to reorder cards.' : 'Drag cards to reorder them.'}
            </p>
          </>
        )}
      </div>

      {openEntryId && (
        <CardDetail
          entryId={openEntryId}
          onClose={() => setOpenEntryId(null)}
          onRemove={() => remove(entries.find((e) => e.id === openEntryId))}
        />
      )}

      {pendingSort && (
        <ConfirmDialog
          title={`Sort by ${SORT_LABELS[pendingSort]}?`}
          message={`This replaces the current order of the ${entries.length} cards in "${activeCollection.name}". You can still drag cards afterwards.`}
          confirmLabel="Sort"
          confirmClass="btn-primary"
          onClose={() => setPendingSort(null)}
          onConfirm={() => {
            dispatch({ type: 'entry/sort', collectionId: activeCollection.id, by: pendingSort })
            setPendingSort(null)
          }}
        />
      )}

      {bulkOpen && (
        <BulkAddDialog
          onClose={() => setBulkOpen(false)}
          onDone={(text) => {
            setBulkOpen(false)
            setMessage(text)
          }}
        />
      )}

      {message && (
        <div className="toast toast-end z-[1000]">
          <div role="status" className="alert alert-success">
            {message}
          </div>
        </div>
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
