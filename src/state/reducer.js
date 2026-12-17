import { newId } from '../utils/ids.js'

export const SCHEMA_VERSION = 1

function now() {
  return new Date().toISOString()
}

export function createCollection(name) {
  const time = now()
  return { id: newId('c'), name, createdAt: time, updatedAt: time, sortBy: 'custom', entries: [] }
}

export function newEntry({ scryfallId, card }) {
  return { id: newId('e'), scryfallId, note: '', card }
}

export function createInitialState() {
  const first = createCollection('My collection')
  return { schemaVersion: SCHEMA_VERSION, activeCollectionId: first.id, collections: [first] }
}

// Applies `change` to one collection and bumps its updatedAt.
function updateCollection(state, collectionId, change) {
  return {
    ...state,
    collections: state.collections.map((c) => (c.id === collectionId ? { ...c, ...change(c), updatedAt: now() } : c)),
  }
}

const compareText = (a = '', b = '') => a.localeCompare(b, 'en', { sensitivity: 'base', numeric: true })
const compareNumberText = (a = '', b = '') => a.localeCompare(b, 'en', { numeric: true })
const byName = (a, b) => compareText(a.card.name, b.card.name)

export const SORT_OPTIONS = ['custom', 'name', 'set', 'released', 'price']

// Returns the entries in display order. 'custom' is the saved drag-and-drop order.
// 'price' needs `priceOf(entry)`, which returns a number or null (no price).
export function sortedEntries(entries, sortBy = 'custom', { priceOf } = {}) {
  if (sortBy === 'price') return sortByPrice(entries, priceOf ?? (() => null))
  const sorter = SORTERS[sortBy]
  return sorter ? [...entries].sort(sorter) : entries
}

// Highest price first; cards without a price go last, by name.
function sortByPrice(entries, priceOf) {
  const amounts = new Map(entries.map((e) => [e.id, priceOf(e)]))
  const valid = (n) => n != null && !Number.isNaN(n)
  return [...entries].sort((a, b) => {
    const pa = amounts.get(a.id)
    const pb = amounts.get(b.id)
    if (valid(pa) !== valid(pb)) return valid(pa) ? -1 : 1
    return (valid(pa) ? pb - pa : 0) || SORTERS.name(a, b)
  })
}

export const SORTERS = {
  name: (a, b) => byName(a, b) || compareText(a.card.setName, b.card.setName),
  set: (a, b) =>
    compareText(a.card.setName, b.card.setName) || compareNumberText(a.card.collectorNumber, b.card.collectorNumber),
  released: (a, b) => compareText(a.card.releasedAt, b.card.releasedAt) || byName(a, b),
}

export function reducer(state, action) {
  switch (action.type) {
    case 'collection/create': {
      const collection = createCollection(action.name.trim() || 'Untitled collection')
      return {
        ...state,
        collections: [...state.collections, collection],
        activeCollectionId: collection.id,
      }
    }

    case 'collection/rename': {
      const name = action.name.trim()
      if (!name) return state
      return updateCollection(state, action.collectionId, () => ({ name }))
    }

    case 'collection/delete': {
      const collections = state.collections.filter((c) => c.id !== action.collectionId)
      if (collections.length === 0) return createInitialState() // Always keep one collection.
      const activeCollectionId =
        state.activeCollectionId === action.collectionId ? collections[0].id : state.activeCollectionId
      return { ...state, collections, activeCollectionId }
    }

    case 'collection/select': {
      if (!state.collections.some((c) => c.id === action.collectionId)) return state
      return { ...state, activeCollectionId: action.collectionId }
    }

    // Each add is one new tile, even if that printing is already in the list.
    case 'entry/add': {
      const entry = newEntry(action)
      return updateCollection(state, action.collectionId, (c) => ({ entries: [...c.entries, entry] }))
    }

    // Adds several cards at the end, in order. items: [{ scryfallId, card }]
    case 'entry/addMany': {
      const added = action.items.map(newEntry)
      return updateCollection(state, action.collectionId, (c) => ({ entries: [...c.entries, ...added] }))
    }

    // Sets the whole list at once (Bulk edit, and its "Undo"). Kept entries
    // keep their ids and notes; new ones come from newEntry.
    case 'entry/replaceAll':
      return updateCollection(state, action.collectionId, () => ({ entries: action.entries }))

    case 'entry/remove':
      return updateCollection(state, action.collectionId, (c) => ({
        entries: c.entries.filter((e) => e.id !== action.entryId),
      }))

    // Puts a removed entry back where it was (used by "Undo").
    case 'entry/restore':
      return updateCollection(state, action.collectionId, (c) => {
        if (c.entries.some((e) => e.id === action.entry.id)) return {}
        const entries = [...c.entries]
        const index = Math.min(Math.max(action.index, 0), entries.length)
        entries.splice(index, 0, action.entry)
        return { entries }
      })

    case 'entry/update':
      return updateCollection(state, action.collectionId, (c) => ({
        entries: c.entries.map((e) => (e.id === action.entryId ? { ...e, note: action.note ?? e.note } : e)),
      }))

    // Swaps an entry's printing. It keeps its id, note and place in the list.
    case 'entry/setPrinting':
      return updateCollection(state, action.collectionId, (c) => ({
        entries: c.entries.map((e) =>
          e.id === action.entryId ? { ...e, scryfallId: action.scryfallId, card: action.card } : e,
        ),
      }))

    case 'entry/move':
      return updateCollection(state, action.collectionId, (c) => {
        const { from, to } = action
        if (from === to || from < 0 || to < 0 || from >= c.entries.length || to >= c.entries.length) {
          return {}
        }
        const entries = [...c.entries]
        const [moved] = entries.splice(from, 1)
        entries.splice(to, 0, moved)
        return { entries }
      })

    // How the collection is shown. The saved custom order (the entries array)
    // is never changed by this, so 'custom' brings it back.
    case 'collection/setSort': {
      if (!SORT_OPTIONS.includes(action.sortBy)) return state
      return updateCollection(state, action.collectionId, () => ({ sortBy: action.sortBy }))
    }

    // mode 'replace': imported collections replace everything.
    // mode 'merge': they are added; on matching ids, onConflict 'overwrite'
    // replaces the existing collection, 'keep-both' adds a renamed copy.
    case 'state/import': {
      const { collections, mode, onConflict = 'keep-both' } = action
      if (mode === 'replace') {
        return { ...state, collections, activeCollectionId: collections[0].id }
      }
      let merged = [...state.collections]
      for (const incoming of collections) {
        const index = merged.findIndex((c) => c.id === incoming.id)
        if (index === -1) merged.push(incoming)
        else if (onConflict === 'overwrite') merged[index] = incoming
        else merged.push({ ...incoming, id: newId('c'), name: `${incoming.name} (imported)` })
      }
      return { ...state, collections: merged }
    }

    default:
      throw new Error(`Unknown action: ${action.type}`)
  }
}
