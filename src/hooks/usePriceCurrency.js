import { useCallback, useSyncExternalStore } from 'react'
import { PRICE_CURRENCY_KEY, loadPriceCurrency, savePriceCurrency } from '../state/storage.js'

// The chosen price currency (eur/usd/tix), shared by every component that
// shows prices: changing it in one place updates all the others.
const CHANGE_EVENT = 'mtg-binder-price-currency-change'

function subscribe(callback) {
  const onStorage = (e) => {
    if (e.key === PRICE_CURRENCY_KEY) callback()
  }
  window.addEventListener(CHANGE_EVENT, callback)
  window.addEventListener('storage', onStorage) // other tabs
  return () => {
    window.removeEventListener(CHANGE_EVENT, callback)
    window.removeEventListener('storage', onStorage)
  }
}

export function usePriceCurrency() {
  const currency = useSyncExternalStore(subscribe, () => loadPriceCurrency())
  const setCurrency = useCallback((value) => {
    savePriceCurrency(value)
    window.dispatchEvent(new Event(CHANGE_EVENT))
  }, [])
  return [currency, setCurrency]
}
