import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useCollectionPrices } from '../hooks/useCollectionPrices.js'
import { usePriceCurrency } from '../hooks/usePriceCurrency.js'
import { sortedEntries } from '../state/reducer.js'
import { CARD_SIZE_MAX, CARD_SIZE_MIN, loadCardSize, loadView, saveCardSize, saveView } from '../state/storage.js'
import { useCollections } from '../state/useCollections.js'
import { toCardSnapshot } from '../utils/cardSnapshot.js'
import { BINDER_GRIDS } from '../utils/binderPages.js'
import { pickPrice } from '../utils/price.js'
import BinderPreview from './BinderPreview.jsx'
import BulkEditDialog from './BulkEditDialog.jsx'
import CardTable from './CardTable.jsx'
import CardDetail from './CardDetail.jsx'
import CardTile from './CardTile.jsx'
import CollectionValue from './CollectionValue.jsx'
import ColumnPicker from './ColumnPicker.jsx'
import SortableGrid, { GRID_CLASSES } from './SortableGrid.jsx'
import StatsView from './StatsView.jsx'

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
  const [bulkOpen, setBulkOpen] = useState(false)
  const [bulkSaved, setBulkSaved] = useState(null) // { message, previous, collectionId } for "Undo"
  const [changed, setChanged] = useState(null) // { collectionId, entryId, previous, label } for "Undo"
  const [cardSize, setCardSize] = useState(() => loadCardSize())
  const [view, setView] = useState(() => loadView()) // { mode: 'grid' | 'binder' | 'table' | 'stats', grid, spreads, columns }
  const binder = view.mode === 'binder'
  const table = view.mode === 'table'
  const stats = view.mode === 'stats'

  const filterText = filter.trim().toLowerCase()
  const sortBy = activeCollection.sortBy ?? 'custom'
  // Drag and drop only makes sense on the full list in custom order.
  const canDrag = sortBy === 'custom' && !filterText
  // Today's prices, shared by the collection value and the price sort.
  const [currency] = usePriceCurrency()
  const ids = useMemo(() => entries.map((e) => e.scryfallId), [entries])
  const prices = useCollectionPrices(ids)
  const { pricesById, cardsById } = prices
  const ordered = useMemo(() => {
    const priceOf = (entry) => {
      const cardPrices = pricesById.get(entry.scryfallId)
      return cardPrices ? pickPrice({ prices: cardPrices }, currency).amount : null
    }
    return sortedEntries(entries, sortBy, { priceOf })
  }, [entries, sortBy, pricesById, currency])
  const visible = useMemo(
    () => (filterText ? ordered.filter((e) => matchesFilter(e, filterText)) : ordered),
    [ordered, filterText],
  )

  // Hide the "Undo" message after a few seconds.
  useEffect(() => {
    if (!removed) return
    const id = setTimeout(() => setRemoved(null), 6000)
    return () => clearTimeout(id)
  }, [removed])

  // Hide the bulk edit "Undo" message after a few seconds.
  useEffect(() => {
    if (!bulkSaved) return
    const id = setTimeout(() => setBulkSaved(null), 8000)
    return () => clearTimeout(id)
  }, [bulkSaved])

  // Hide the "Changed printing" message after a few seconds.
  useEffect(() => {
    if (!changed) return
    const id = setTimeout(() => setChanged(null), 6000)
    return () => clearTimeout(id)
  }, [changed])

  function changePrinting(entry, printing) {
    dispatch({
      type: 'entry/setPrinting',
      collectionId: activeCollection.id,
      entryId: entry.id,
      scryfallId: printing.id,
      card: toCardSnapshot(printing),
    })
    setChanged({
      collectionId: activeCollection.id,
      entryId: entry.id,
      previous: { scryfallId: entry.scryfallId, card: entry.card },
      label: `${printing.set.toUpperCase()} #${printing.collector_number}`,
    })
    setRemoved(null)
    setBulkSaved(null)
  }

  function undoChangePrinting() {
    dispatch({
      type: 'entry/setPrinting',
      collectionId: changed.collectionId,
      entryId: changed.entryId,
      ...changed.previous,
    })
    setChanged(null)
  }

  function changeView(change) {
    const next = { ...view, ...change }
    setView(next)
    saveView(next)
  }

  function changeCardSize(size) {
    setCardSize(size)
    saveCardSize(size)
  }

  function remove(entry) {
    const index = entries.findIndex((e) => e.id === entry.id)
    dispatch({ type: 'entry/remove', collectionId: activeCollection.id, entryId: entry.id })
    setRemoved({ entry, index, collectionId: activeCollection.id })
    setBulkSaved(null)
    setChanged(null)
    setOpenEntryId(null)
  }

  function undoRemove() {
    dispatch({ type: 'entry/restore', ...removed })
    setRemoved(null)
  }

  function undoBulkEdit() {
    dispatch({ type: 'entry/replaceAll', collectionId: bulkSaved.collectionId, entries: bulkSaved.previous })
    setBulkSaved(null)
  }

  return (
    <section
      className="card bg-base-100 shadow-sm"
      aria-labelledby="collection-heading"
      style={{ '--card-size': `${cardSize}px` }}
    >
      <div className="card-body gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 id="collection-heading" className="card-title">
              {activeCollection.name}
            </h2>
            <span className="text-sm text-base-content/60">
              {filterText ? `${visible.length} of ${entries.length}` : entries.length}{' '}
              {entries.length === 1 ? 'card' : 'cards'}
            </span>
            {entries.length > 0 && (
              <CollectionValue entries={entries} visible={visible} filtered={Boolean(filterText)} prices={prices} />
            )}
          </div>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            {entries.length > 0 && (
              <>
                <div className="join" role="group" aria-label="View">
                  {[
                    ['grid', 'Cards'],
                    ['binder', 'Binder pages'],
                    ['table', 'Table'],
                    ['stats', 'Stats'],
                  ].map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      className={`btn btn-sm join-item ${view.mode === mode ? 'btn-active btn-neutral' : 'btn-outline'}`}
                      aria-pressed={view.mode === mode}
                      onClick={() => changeView({ mode })}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {!table && !stats && (
                  <label className="flex items-center gap-2 text-sm text-base-content/70" title="Card size">
                    <svg className="h-3 w-3" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <rect x="5" y="2" width="14" height="20" rx="2" />
                    </svg>
                    <input
                      type="range"
                      className="range range-xs w-28"
                      min={CARD_SIZE_MIN}
                      max={CARD_SIZE_MAX}
                      step={10}
                      value={cardSize}
                      aria-label="Card size"
                      onChange={(e) => changeCardSize(Number(e.target.value))}
                    />
                    <svg className="h-4.5 w-4.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <rect x="4" y="0" width="16" height="24" rx="2" />
                    </svg>
                  </label>
                )}
                {table && <ColumnPicker columnIds={view.columns} onChange={(columns) => changeView({ columns })} />}
                {!stats && (
                  <label className="select select-sm w-52">
                    <span className="label">Sort by</span>
                    <select
                      aria-label="Sort collection"
                      value={sortBy}
                      onChange={(e) =>
                        dispatch({
                          type: 'collection/setSort',
                          collectionId: activeCollection.id,
                          sortBy: e.target.value,
                        })
                      }
                    >
                      <option value="custom">Custom order</option>
                      <option value="name">Name</option>
                      <option value="set">Set and number</option>
                      <option value="released">Release date</option>
                      <option value="price">Price</option>
                    </select>
                  </label>
                )}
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
                    placeholder={binder ? 'Find by name, set or note' : 'Filter by name, set or note'}
                    aria-label="Filter collection"
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                  />
                </label>
              </>
            )}
            <button type="button" className="btn btn-sm btn-outline" onClick={() => setBulkOpen(true)}>
              Bulk edit
            </button>
          </div>
        </div>

        {binder && entries.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2" data-testid="binder-options">
            <label className="select select-sm w-56">
              <span className="label">Pockets</span>
              <select
                aria-label="Binder page grid"
                value={view.grid}
                onChange={(e) => changeView({ grid: e.target.value })}
              >
                {BINDER_GRIDS.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.cols}×{g.rows} ({g.cols * g.rows} per page)
                  </option>
                ))}
              </select>
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="toggle toggle-sm"
                checked={view.spreads}
                onChange={(e) => changeView({ spreads: e.target.checked })}
              />
              Facing pages
            </label>
          </div>
        )}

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
        ) : binder ? (
          <>
            <BinderPreview
              entries={ordered}
              gridId={view.grid}
              spreads={view.spreads}
              isMatch={filterText ? (entry) => matchesFilter(entry, filterText) : null}
              onOpen={(entry) => setOpenEntryId(entry.id)}
              onRemove={remove}
            />
            <p className="text-xs text-base-content/50">
              A preview of how the cards fill binder pages, in the current sort order. Choose “Cards” and “Custom order”
              to drag cards.
            </p>
          </>
        ) : visible.length === 0 ? (
          <p className="py-6 text-center text-sm text-base-content/60">No cards match “{filter.trim()}”.</p>
        ) : stats ? (
          <>
            <StatsView
              entries={visible}
              cardsById={cardsById}
              loading={prices.loading}
              error={prices.error}
              currency={currency}
              onOpen={(entry) => setOpenEntryId(entry.id)}
            />
            <p className="text-xs text-base-content/50">
              {filterText
                ? `Stats for the ${visible.length} ${visible.length === 1 ? 'card' : 'cards'} matching the filter.`
                : 'Stats for the whole collection. Use the filter to see stats for part of it, e.g. one set.'}{' '}
              Prices change daily; the value uses the currency chosen above.
            </p>
          </>
        ) : table ? (
          <>
            <CardTable
              entries={visible}
              columnIds={view.columns}
              cardsById={cardsById}
              loading={prices.loading}
              error={prices.error}
              currency={currency}
              onOpen={(entry) => setOpenEntryId(entry.id)}
              onRemove={remove}
            />
            <p className="text-xs text-base-content/50">
              Click a row to see the card. Rows follow the current sort and filter; choose “Cards” and “Custom order” to
              drag cards.
            </p>
          </>
        ) : (
          <>
            {canDrag ? (
              <SortableGrid
                entries={entries}
                onMove={(from, to) => dispatch({ type: 'entry/move', collectionId: activeCollection.id, from, to })}
                onOpen={(entry) => setOpenEntryId(entry.id)}
                onRemove={remove}
              />
            ) : (
              <ul className={GRID_CLASSES}>
                {visible.map((entry) => (
                  <li key={entry.id}>
                    <CardTile entry={entry} onOpen={() => setOpenEntryId(entry.id)} onRemove={() => remove(entry)} />
                  </li>
                ))}
              </ul>
            )}
            <p className="text-xs text-base-content/50">
              {canDrag
                ? 'Drag cards to reorder them. This custom order is saved.'
                : sortBy === 'price'
                  ? `Highest ${currency.toUpperCase()} price first, cards without a price last. Choose "Custom order" to drag cards.`
                  : sortBy !== 'custom'
                    ? 'Choose "Custom order" to drag cards. Your custom order is kept.'
                    : 'Clear the filter to reorder cards.'}
            </p>
          </>
        )}
      </div>

      {openEntryId && (
        <CardDetail
          entryId={openEntryId}
          onClose={() => setOpenEntryId(null)}
          onRemove={() => remove(entries.find((e) => e.id === openEntryId))}
          onChangePrinting={changePrinting}
        />
      )}

      {bulkOpen && (
        <BulkEditDialog
          onClose={() => setBulkOpen(false)}
          onDone={(saved) => {
            setBulkOpen(false)
            setRemoved(null)
            setChanged(null)
            setBulkSaved(saved)
          }}
        />
      )}

      {bulkSaved && (
        <div className="toast toast-end z-[1000]">
          <div role="status" className="alert alert-success">
            <span>{bulkSaved.message}</span>
            <button type="button" className="btn btn-sm" onClick={undoBulkEdit}>
              Undo
            </button>
          </div>
        </div>
      )}

      {/* On <body> so the open card detail's backdrop doesn't dim it. */}
      {changed &&
        createPortal(
          <div className="toast toast-end z-[1000]">
            <div role="status" className="alert alert-success">
              <span>Changed printing to {changed.label}</span>
              <button type="button" className="btn btn-sm" onClick={undoChangePrinting}>
                Undo
              </button>
            </div>
          </div>,
          document.body,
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
