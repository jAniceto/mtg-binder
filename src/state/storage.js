import { SCHEMA_VERSION, createInitialState } from './reducer.js'
import { COLUMN_IDS, DEFAULT_COLUMNS } from '../utils/tableColumns.js'

export const STORAGE_KEY = 'mtg-binder'

function isValidState(value) {
  return (
    value &&
    typeof value === 'object' &&
    value.schemaVersion === SCHEMA_VERSION &&
    Array.isArray(value.collections) &&
    value.collections.length > 0 &&
    value.collections.every((c) => c && typeof c.id === 'string' && Array.isArray(c.entries))
  )
}

// Reads saved state. Falls back to a fresh state if nothing is saved or
// the saved data can't be read, and says why in `problem`.
export function loadState(storage = globalThis.localStorage) {
  let raw
  try {
    raw = storage.getItem(STORAGE_KEY)
  } catch {
    return { state: createInitialState(), problem: 'Browser storage is not available, so changes will not be saved.' }
  }
  if (raw == null) return { state: createInitialState(), problem: null }

  try {
    const parsed = JSON.parse(raw)
    if (!isValidState(parsed)) throw new Error('invalid')
    const activeExists = parsed.collections.some((c) => c.id === parsed.activeCollectionId)
    const state = activeExists ? parsed : { ...parsed, activeCollectionId: parsed.collections[0].id }
    return { state, problem: null }
  } catch {
    // Keep the unreadable data so it isn't lost when we save over it.
    try {
      storage.setItem(`${STORAGE_KEY}-unreadable-${Date.now()}`, raw)
    } catch {
      // Nothing more we can do.
    }
    return {
      state: createInitialState(),
      problem:
        'Your saved collections could not be read. A copy was kept in browser storage and a new collection was started.',
    }
  }
}

// Returns null on success, or a message if saving failed.
export function saveState(state, storage = globalThis.localStorage) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state))
    return null
  } catch (err) {
    if (err?.name === 'QuotaExceededError') {
      return 'Browser storage is full, so your latest changes were not saved.'
    }
    return 'Your latest changes could not be saved to browser storage.'
  }
}

// Card size in the collection grid (minimum tile width in px). One setting
// for every collection, kept apart from the collections so backups don't change.
export const CARD_SIZE_KEY = 'mtg-binder-card-size'
export const CARD_SIZE_MIN = 100
export const CARD_SIZE_MAX = 300
export const CARD_SIZE_DEFAULT = 150

export function loadCardSize(storage = globalThis.localStorage) {
  try {
    const value = Number(storage.getItem(CARD_SIZE_KEY))
    if (value >= CARD_SIZE_MIN && value <= CARD_SIZE_MAX) return value
  } catch {
    // Fall through to the default.
  }
  return CARD_SIZE_DEFAULT
}

export function saveCardSize(size, storage = globalThis.localStorage) {
  try {
    storage.setItem(CARD_SIZE_KEY, String(size))
  } catch {
    // Not worth a warning: the size just won't be remembered.
  }
}

// Which price the card details show: 'eur', 'usd' or 'tix'. One setting for
// every collection, kept out of backups like the card size.
export const PRICE_CURRENCY_KEY = 'mtg-binder-price-currency'
export const PRICE_CURRENCIES = ['eur', 'usd', 'tix']
export const PRICE_CURRENCY_DEFAULT = 'eur'

export function loadPriceCurrency(storage = globalThis.localStorage) {
  try {
    const value = storage.getItem(PRICE_CURRENCY_KEY)
    if (PRICE_CURRENCIES.includes(value)) return value
  } catch {
    // Fall through to the default.
  }
  return PRICE_CURRENCY_DEFAULT
}

export function savePriceCurrency(currency, storage = globalThis.localStorage) {
  try {
    storage.setItem(PRICE_CURRENCY_KEY, currency)
  } catch {
    // Not worth a warning: the choice just won't be remembered.
  }
}

// Collection view: 'grid' (the card list), 'binder' (binder page preview) or
// 'table' (a text table), 'stats' (collection statistics), with the binder's pocket grid, whether pages are
// shown as facing pairs, and which table columns are shown.
// One setting for every collection, kept out of backups like the card size.
export const VIEW_KEY = 'mtg-binder-view'
export const VIEW_MODES = ['grid', 'binder', 'table', 'stats']
export const VIEW_DEFAULT = { mode: 'grid', grid: '3x3', spreads: true, columns: DEFAULT_COLUMNS }

export function loadView(storage = globalThis.localStorage) {
  try {
    const saved = JSON.parse(storage.getItem(VIEW_KEY))
    if (saved && typeof saved === 'object') {
      const columns = Array.isArray(saved.columns) ? saved.columns.filter((id) => COLUMN_IDS.includes(id)) : null
      return {
        mode: VIEW_MODES.includes(saved.mode) ? saved.mode : 'grid',
        grid: typeof saved.grid === 'string' ? saved.grid : VIEW_DEFAULT.grid,
        spreads: saved.spreads !== false,
        columns: columns?.length ? columns : [...DEFAULT_COLUMNS],
      }
    }
  } catch {
    // Fall through to the default.
  }
  return { ...VIEW_DEFAULT, columns: [...DEFAULT_COLUMNS] }
}

export function saveView(view, storage = globalThis.localStorage) {
  try {
    storage.setItem(VIEW_KEY, JSON.stringify(view))
  } catch {
    // Not worth a warning: the choice just won't be remembered.
  }
}
