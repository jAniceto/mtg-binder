import { useEffect, useState } from 'react'
import { getCard } from '../api/scryfall.js'
import { PRICE_CURRENCIES, loadPriceCurrency, savePriceCurrency } from '../state/storage.js'
import { pickPrice } from '../utils/price.js'

// Today's price of one printing. Fetched from Scryfall each time the details
// open, so it is never stale; prices are not stored in the collection.
export default function CardPrice({ scryfallId }) {
  const [currency, setCurrency] = useState(loadPriceCurrency)
  const [result, setResult] = useState({ id: null, card: null, error: '' })

  useEffect(() => {
    const controller = new AbortController()
    getCard(scryfallId, { signal: controller.signal })
      .then((card) => setResult({ id: scryfallId, card, error: '' }))
      .catch((err) => {
        if (err.name !== 'AbortError') setResult({ id: scryfallId, card: null, error: 'Price unavailable' })
      })
    return () => controller.abort()
  }, [scryfallId])

  function choose(value) {
    setCurrency(value)
    savePriceCurrency(value)
  }

  const loading = result.id !== scryfallId
  const price = result.card ? pickPrice(result.card, currency) : null

  let value
  if (loading) value = <span className="loading loading-dots loading-xs" aria-label="Loading price" />
  else if (result.error) value = <span className="text-base-content/60">{result.error}</span>
  else if (!price.text) value = <span className="text-base-content/60">No price</span>
  else {
    const label = (
      <>
        {price.text}
        {price.finish && <span className="text-base-content/60"> ({price.finish})</span>}
      </>
    )
    value = price.shopUrl ? (
      <a className="link" href={price.shopUrl} target="_blank" rel="noreferrer" title={`Buy on ${price.shopName}`}>
        {label}
      </a>
    ) : (
      label
    )
  }

  return (
    <>
      <dt className="text-base-content/60">Price</dt>
      <dd className="flex flex-wrap items-center gap-2" data-testid="card-price">
        <span className="font-medium">{value}</span>
        <span className="join" role="group" aria-label="Price currency">
          {PRICE_CURRENCIES.map((c) => (
            <button
              key={c}
              type="button"
              className={`btn join-item btn-xs ${c === currency ? 'btn-active btn-neutral' : ''}`}
              aria-pressed={c === currency}
              onClick={() => choose(c)}
            >
              {c.toUpperCase()}
            </button>
          ))}
        </span>
      </dd>
    </>
  )
}
