import { useEffect, useMemo, useState } from 'react'
import { getCardsByIds } from '../api/scryfall.js'

// Today's Scryfall data for many printings (prices, rules text, flavor text...),
// kept in memory for this browser session only (never in localStorage or
// backups). Maps scryfallId -> full Scryfall card, or null when Scryfall
// doesn't know the id.
const cardCache = new Map()

// Returns { pricesById, cardsById, loading, error, refresh } for the given ids.
// pricesById maps to each card's `prices`; cardsById to the whole card (used
// by the table view). Only ids not fetched yet this session are requested, so
// adding a card fetches one.
export function useCollectionPrices(ids) {
  const [version, setVersion] = useState(0) // bumps when the cache changes
  const [failed, setFailed] = useState({ key: null, error: '' })

  const unique = useMemo(() => [...new Set(ids)], [ids])
  // `version` is a dependency so these are recomputed after the cache changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const missing = useMemo(() => unique.filter((id) => !cardCache.has(id)), [unique, version])
  const missingKey = missing.join(',')

  useEffect(() => {
    if (!missingKey) return
    const wanted = missingKey.split(',')
    const controller = new AbortController()
    getCardsByIds(wanted, {
      signal: controller.signal,
      onBatch: (cards, batchIds) => {
        for (const id of batchIds) cardCache.set(id, null)
        for (const card of cards) cardCache.set(card.id, card)
      },
    })
      .then(() => setVersion((v) => v + 1))
      .catch((err) => {
        if (err.name === 'AbortError') return
        setFailed({ key: missingKey, error: 'Prices unavailable' })
        setVersion((v) => v + 1) // show the batches that did arrive
      })
    return () => controller.abort()
  }, [missingKey])

  const error = missingKey && failed.key === missingKey ? failed.error : ''
  const loading = missing.length > 0 && !error

  const cardsById = useMemo(() => {
    const map = new Map()
    for (const id of unique) if (cardCache.has(id)) map.set(id, cardCache.get(id))
    return map
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unique, version])

  const pricesById = useMemo(() => {
    const map = new Map()
    for (const [id, card] of cardsById) map.set(id, card ? (card.prices ?? {}) : null)
    return map
  }, [cardsById])

  function refresh() {
    for (const id of unique) cardCache.delete(id)
    setFailed({ key: null, error: '' })
    setVersion((v) => v + 1)
  }

  return { pricesById, cardsById, loading, error, refresh }
}
