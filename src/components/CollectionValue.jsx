import { useMemo } from 'react'
import { useCollectionPrices } from '../hooks/useCollectionPrices.js'
import { usePriceCurrency } from '../hooks/usePriceCurrency.js'
import { PRICE_CURRENCIES } from '../state/storage.js'
import { formatPrice, pickPrice } from '../utils/price.js'

// Adds up today's price of each card, the same price the card details show.
function total(entries, pricesById, currency) {
  let sum = 0
  let unpriced = 0
  for (const entry of entries) {
    const prices = pricesById.get(entry.scryfallId)
    const amount = prices ? pickPrice({ prices }, currency).amount : null
    if (amount == null || Number.isNaN(amount)) unpriced += 1
    else sum += amount
  }
  return { sum, unpriced }
}

// Total value of the collection for the collection header. `visible` is the
// filtered list; when it differs from `entries` both totals are shown.
export default function CollectionValue({ entries, visible, filtered }) {
  const [currency, setCurrency] = usePriceCurrency()
  const ids = useMemo(() => entries.map((e) => e.scryfallId), [entries])
  const { pricesById, loading, error, refresh } = useCollectionPrices(ids)

  const all = useMemo(() => total(entries, pricesById, currency), [entries, pricesById, currency])
  const shown = useMemo(() => total(visible, pricesById, currency), [visible, pricesById, currency])

  let value
  if (loading) value = <span className="loading loading-dots loading-xs" aria-label="Loading collection value" />
  else if (error) value = <span>{error}</span>
  else {
    const totalText = formatPrice(all.sum, currency)
    const missing = filtered ? shown.unpriced : all.unpriced
    value = (
      <>
        <span className="font-medium text-base-content">
          {filtered ? `${formatPrice(shown.sum, currency)} of ${totalText}` : totalText}
        </span>
        {missing > 0 && (
          <span title="Cards Scryfall has no price for in this currency are not counted.">
            {' '}
            ({missing} without a price)
          </span>
        )}
      </>
    )
  }

  return (
    <span className="flex items-center gap-2 text-sm text-base-content/60" data-testid="collection-value">
      <span data-testid="collection-value-text">{value}</span>
      <span className="join" role="group" aria-label="Collection value currency">
        {PRICE_CURRENCIES.map((c) => (
          <button
            key={c}
            type="button"
            className={`btn join-item btn-xs ${c === currency ? 'btn-active btn-neutral' : ''}`}
            aria-pressed={c === currency}
            onClick={() => setCurrency(c)}
          >
            {c.toUpperCase()}
          </button>
        ))}
      </span>
      <button
        type="button"
        className="btn btn-ghost btn-xs btn-square"
        aria-label="Refresh prices"
        title="Refresh prices"
        disabled={loading}
        onClick={refresh}
      >
        <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6" />
        </svg>
      </button>
    </span>
  )
}
