import { useMemo } from 'react'
import { visibleColumns } from '../utils/tableColumns.js'

// The collection as a text table, one row per card, in the current sort and
// filter. `columnIds` picks the columns. Columns that need more than the saved
// snapshot (flavor text, prices...) read `cardsById`, the full Scryfall cards
// that CollectionView fetches once per session.
export default function CardTable({ entries, columnIds, cardsById, loading, error, currency, onOpen, onRemove }) {
  const columns = useMemo(() => visibleColumns(columnIds), [columnIds])

  function cell(column, entry) {
    if (!column.needsCard) return column.value(entry, null, { currency })
    const card = cardsById.get(entry.scryfallId)
    if (card === undefined) {
      if (loading) return <span className="skeleton inline-block h-3 w-12 align-middle" aria-label="Loading" />
      return (
        <span className="text-base-content/40" title={error || 'Not available'}>
          —
        </span>
      )
    }
    if (card === null)
      return (
        <span className="text-base-content/40" title="Scryfall doesn't know this printing">
          —
        </span>
      )
    return column.value(entry, card, { currency })
  }

  return (
    <div className="overflow-x-auto rounded-box border border-base-300" data-testid="card-table">
      <table className="table table-sm table-zebra table-pin-rows">
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.id}
                scope="col"
                className={`${column.align === 'right' ? 'text-right' : ''} ${column.id === 'price' ? 'whitespace-nowrap' : ''}`}
              >
                {column.id === 'price' ? `Price (${currency.toUpperCase()})` : column.label}
              </th>
            ))}
            <th scope="col">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <tr
              key={entry.id}
              className="group cursor-pointer hover:bg-base-200"
              onClick={() => onOpen(entry)}
              data-testid="card-row"
            >
              {columns.map((column) =>
                column.id === 'name' ? (
                  <th key={column.id} scope="row" className="min-w-40 font-medium">
                    <button
                      type="button"
                      className="link link-hover text-left"
                      onClick={(e) => {
                        e.stopPropagation()
                        onOpen(entry)
                      }}
                      aria-label={`${entry.card.name}, ${entry.card.setName}. Show details`}
                    >
                      {entry.card.name}
                    </button>
                  </th>
                ) : (
                  <td
                    key={column.id}
                    data-column={column.id}
                    className={[
                      column.align === 'right' ? 'text-right tabular-nums' : '',
                      column.wide ? `${column.wide} whitespace-pre-line` : 'whitespace-nowrap',
                      column.id === 'flavor' ? 'italic' : '',
                    ].join(' ')}
                  >
                    {cell(column, entry)}
                  </td>
                ),
              )}
              <td className="w-8 text-right">
                <button
                  type="button"
                  className="btn btn-circle btn-ghost btn-xs opacity-40 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-error hover:text-error-content"
                  onClick={(e) => {
                    e.stopPropagation()
                    onRemove(entry)
                  }}
                  aria-label={`Remove ${entry.card.name}`}
                  title="Remove"
                >
                  ✕
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
