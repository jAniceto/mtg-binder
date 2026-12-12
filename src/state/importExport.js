import { newId } from '../utils/ids.js'
import { SCHEMA_VERSION, SORT_OPTIONS } from './reducer.js'

export const APP_ID = 'mtg-binder'

export class ImportError extends Error {
  constructor(message) {
    super(message)
    this.name = 'ImportError'
  }
}

// ---------- Export ----------

// Same shape as the saved app state, plus a few labels.
// Pass collectionId to export just one collection.
export function buildExport(state, collectionId = null) {
  const collections = collectionId ? state.collections.filter((c) => c.id === collectionId) : state.collections
  return {
    app: APP_ID,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    collections,
  }
}

export function exportFileName(collectionName = null, date = new Date()) {
  const day = date.toISOString().slice(0, 10)
  if (!collectionName) return `${APP_ID}-${day}.json`
  const slug =
    collectionName
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'collection'
  return `${APP_ID}-${slug}-${day}.json`
}

// Starts a browser download of `data` as a JSON file.
export function downloadJson(data, fileName) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// ---------- Import ----------

// Upgrades files saved by older versions of the app, one version at a time.
// Add a step here whenever SCHEMA_VERSION goes up.
const MIGRATIONS = {
  // 1: (data) => ({ ...data, schemaVersion: 2, ... }),
}

export function migrate(data) {
  let current = data
  while (current.schemaVersion < SCHEMA_VERSION) {
    const step = MIGRATIONS[current.schemaVersion]
    if (!step)
      throw new ImportError(`This file uses an old format (version ${current.schemaVersion}) that can't be read.`)
    current = step(current)
  }
  return current
}

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const str = (v) => (typeof v === 'string' ? v : '')
const strOrNull = (v) => (typeof v === 'string' && v ? v : null)

function cleanCard(card) {
  return {
    name: card.name,
    set: str(card.set),
    setName: str(card.setName),
    collectorNumber: str(card.collectorNumber),
    rarity: str(card.rarity),
    releasedAt: str(card.releasedAt),
    imageSmall: strOrNull(card.imageSmall),
    imageNormal: strOrNull(card.imageNormal),
    scryfallUri: strOrNull(card.scryfallUri),
  }
}

function cleanCollection(raw, index) {
  const label = `Collection ${index + 1}`
  if (!isObject(raw)) throw new ImportError(`${label} is not valid.`)
  if (typeof raw.name !== 'string' || !raw.name.trim()) throw new ImportError(`${label} has no name.`)
  if (!Array.isArray(raw.entries)) throw new ImportError(`"${raw.name}" has no card list.`)

  const seenIds = new Set()
  const entries = raw.entries.map((e, i) => {
    if (!isObject(e) || typeof e.scryfallId !== 'string' || !isObject(e.card) || typeof e.card.name !== 'string') {
      throw new ImportError(`Card ${i + 1} in "${raw.name}" is not valid.`)
    }
    // Give a fresh id to missing or repeated ids so drag and drop keeps working.
    let id = typeof e.id === 'string' && e.id ? e.id : newId('e')
    if (seenIds.has(id)) id = newId('e')
    seenIds.add(id)
    return { id, scryfallId: e.scryfallId, note: str(e.note), card: cleanCard(e.card) }
  })

  const now = new Date().toISOString()
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : newId('c'),
    name: raw.name.trim(),
    createdAt: str(raw.createdAt) || now,
    updatedAt: str(raw.updatedAt) || now,
    sortBy: SORT_OPTIONS.includes(raw.sortBy) ? raw.sortBy : 'custom',
    entries,
  }
}

// Reads the text of an export file. Returns { collections, cardCount }
// or throws ImportError with a message that can be shown as is.
export function parseImport(text) {
  let data
  try {
    data = JSON.parse(text)
  } catch {
    throw new ImportError("This file isn't valid JSON.")
  }
  if (!isObject(data) || !Array.isArray(data.collections)) {
    throw new ImportError("This doesn't look like an MtG Binder export file.")
  }
  if (!Number.isInteger(data.schemaVersion) || data.schemaVersion < 1) {
    throw new ImportError("This file has no format version, so it can't be read.")
  }
  if (data.schemaVersion > SCHEMA_VERSION) {
    throw new ImportError('This file was made by a newer version of MtG Binder. Update the app and try again.')
  }
  const migrated = migrate(data)
  if (migrated.collections.length === 0) throw new ImportError('This file has no collections.')

  const seenIds = new Set()
  const collections = migrated.collections.map((raw, i) => {
    const c = cleanCollection(raw, i)
    if (seenIds.has(c.id)) c.id = newId('c')
    seenIds.add(c.id)
    return c
  })
  return { collections, cardCount: collections.reduce((n, c) => n + c.entries.length, 0) }
}

// Ids of imported collections that already exist in the app.
export function findConflicts(state, collections) {
  const existing = new Set(state.collections.map((c) => c.id))
  return collections.filter((c) => existing.has(c.id))
}
