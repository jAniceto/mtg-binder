import { useMemo } from 'react'
import { computeStats } from '../utils/collectionStats.js'
import { formatPrice } from '../utils/price.js'

const RARITY_COLORS = { mythic: '#ea580c', rare: '#ca8a04', uncommon: '#64748b', common: '#1f2937', special: '#7c3aed' }
const MANA_COLORS = {
  W: '#e9dfb8',
  U: '#3b82f6',
  B: '#374151',
  R: '#ef4444',
  G: '#22c55e',
  multi: '#eab308',
  colorless: '#9ca3af',
}

function Tile({ label, children }) {
  return (
    <div className="rounded-box bg-base-200 px-4 py-3">
      <div className="text-xs tracking-wide text-base-content/60 uppercase">{label}</div>
      <div className="text-2xl font-bold">{children}</div>
    </div>
  )
}

function Bars({ title, rows, colorOf, testId, pending }) {
  const max = Math.max(1, ...rows.map((r) => r.count))
  return (
    <section data-testid={testId}>
      <h3 className="mb-2 font-semibold">{title}</h3>
      {pending ? (
        <div className="skeleton h-24 w-full" />
      ) : (
        <ul className="flex flex-col gap-1.5 text-sm">
          {rows.map((row) => (
            <li key={row.id} className="flex items-center gap-2" data-label={row.label} data-count={row.count}>
              <span className="w-24 shrink-0">{row.label}</span>
              <span className="h-3 flex-1 overflow-hidden rounded bg-base-200">
                <span
                  className="block h-full rounded"
                  style={{
                    width: `${(row.count / max) * 100}%`,
                    background: colorOf ? colorOf(row) : 'var(--color-primary)',
                  }}
                />
              </span>
              <span className="w-8 text-right text-base-content/60 tabular-nums">{row.count}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Curve({ rows, pending, lands }) {
  const max = Math.max(1, ...rows.map((r) => r.count))
  return (
    <section data-testid="stats-curve">
      <h3 className="mb-2 font-semibold">Mana curve</h3>
      {pending ? (
        <div className="skeleton h-32 w-full" />
      ) : (
        <>
          <div className="flex h-32 items-end gap-2 border-b border-base-300 pt-5">
            {rows.map((row) => (
              <div
                key={row.label}
                className="relative flex-1 rounded-t bg-primary"
                style={{ height: `${(row.count / max) * 100}%` }}
                title={`Mana value ${row.label}: ${row.count}`}
                data-count={row.count}
              >
                <span className="absolute -top-4.5 w-full text-center text-xs text-base-content/60">{row.count}</span>
              </div>
            ))}
          </div>
          <div className="mt-1 flex gap-2 text-xs text-base-content/50">
            {rows.map((row) => (
              <span key={row.label} className="flex-1 text-center">
                {row.label}
              </span>
            ))}
          </div>
          {lands > 0 && (
            <p className="mt-1 text-xs text-base-content/50">
              {lands} {lands === 1 ? 'land is' : 'lands are'} left out of colors and the curve.
            </p>
          )}
        </>
      )}
    </section>
  )
}

// Collection statistics: counts, value, rarity, colors, types, mana curve,
// top sets and most valuable cards. `entries` is the filtered list, so the
// stats follow the filter. `cardsById`/`loading`/`error` come from
// useCollectionPrices in CollectionView.
export default function StatsView({ entries, cardsById, loading, error, currency, onOpen }) {
  const stats = useMemo(() => computeStats(entries, cardsById, currency), [entries, cardsById, currency])
  const pending = loading && stats.missingCards > 0

  let valueText
  if (pending) valueText = <span className="loading loading-dots loading-sm" aria-label="Loading value" />
  else valueText = formatPrice(stats.value, currency)

  return (
    <div className="flex flex-col gap-6" data-testid="stats-view">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Cards">
          <span data-testid="stats-cards">{stats.cards}</span>
        </Tile>
        <Tile label="Unique cards">
          <span data-testid="stats-unique">{stats.unique}</span>
        </Tile>
        <Tile label="Sets">
          <span data-testid="stats-sets">{stats.setCount}</span>
        </Tile>
        <Tile label={`Value (${currency.toUpperCase()})`}>
          <span data-testid="stats-value">{valueText}</span>
        </Tile>
      </div>

      {error && stats.missingCards > 0 && (
        <p role="alert" className="text-sm text-warning">
          Couldn’t load details for {stats.missingCards} {stats.missingCards === 1 ? 'card' : 'cards'} from Scryfall, so
          colors, types, curve and value leave {stats.missingCards === 1 ? 'it' : 'them'} out.
        </p>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 xl:grid-cols-3">
        <div className="flex flex-col gap-6">
          <Bars title="Rarity" rows={stats.rarity} colorOf={(r) => RARITY_COLORS[r.id]} testId="stats-rarity" />
          <Bars
            title="Colors"
            rows={stats.colors}
            colorOf={(r) => MANA_COLORS[r.id]}
            testId="stats-colors"
            pending={pending}
          />
        </div>
        <div className="flex flex-col gap-6">
          <Bars title="Card types" rows={stats.types} testId="stats-types" pending={pending} />
          <Curve rows={stats.curve} pending={pending} lands={stats.lands} />
        </div>
        <div className="flex flex-col gap-6">
          <section data-testid="stats-top-sets">
            <h3 className="mb-2 font-semibold">Top sets</h3>
            <table className="table table-sm text-sm [&_td]:py-1.5 [&_td]:text-sm">
              <tbody>
                {stats.topSets.map((set) => (
                  <tr key={set.code}>
                    <td className="px-0">
                      {set.name} ({set.code.toUpperCase()})
                    </td>
                    <td className="px-0 text-right tabular-nums">{set.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <section data-testid="stats-most-valuable">
            <h3 className="mb-2 font-semibold">Most valuable</h3>
            {pending ? (
              <div className="skeleton h-24 w-full" />
            ) : stats.mostValuable.length === 0 ? (
              <p className="text-sm text-base-content/60">No prices in {currency.toUpperCase()}.</p>
            ) : (
              <table className="table table-sm text-sm [&_td]:py-1.5 [&_td]:text-sm">
                <tbody>
                  {stats.mostValuable.map(({ entry, amount }) => (
                    <tr key={entry.id} className="cursor-pointer hover:bg-base-200" onClick={() => onOpen(entry)}>
                      <td className="px-0">
                        {entry.card.name} <span className="text-base-content/50">({entry.card.set.toUpperCase()})</span>
                      </td>
                      <td className="px-0 text-right tabular-nums">{formatPrice(amount, currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {!pending && stats.unpriced > 0 && (
              <p className="mt-1 text-xs text-base-content/50">
                {stats.unpriced} {stats.unpriced === 1 ? 'card has' : 'cards have'} no {currency.toUpperCase()} price.
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
