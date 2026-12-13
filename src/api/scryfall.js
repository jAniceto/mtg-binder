// Small client for the Scryfall API (https://scryfall.com/docs/api).
//
// Scryfall rate limits: 2 requests/second for /cards/search, /cards/named,
// /cards/random and /cards/collection; 10 requests/second for everything else.
// A 429 blocks access for 30 seconds, so every request goes through a queue
// that keeps at least that much time between calls of the same kind.

const BASE_URL = 'https://api.scryfall.com'

const SLOW_ENDPOINTS = ['/cards/search', '/cards/named', '/cards/random', '/cards/collection']
const SLOW_INTERVAL_MS = 500
const FAST_INTERVAL_MS = 100

export class ScryfallError extends Error {
  constructor(message, { status = 0, code = '', details = '' } = {}) {
    super(message)
    this.name = 'ScryfallError'
    this.status = status
    this.code = code
    this.details = details
  }
}

// One promise chain per rate-limit class. Each request waits for the
// previous one in its class, then for the minimum interval.
const queues = {
  slow: { tail: Promise.resolve(), last: 0, interval: SLOW_INTERVAL_MS },
  fast: { tail: Promise.resolve(), last: 0, interval: FAST_INTERVAL_MS },
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function abortError() {
  return new DOMException('The request was aborted.', 'AbortError')
}

function schedule(path, task, signal) {
  const queue = SLOW_ENDPOINTS.some((p) => path.startsWith(p)) ? queues.slow : queues.fast
  const run = queue.tail.then(async () => {
    if (signal?.aborted) throw abortError()
    const wait = queue.last + queue.interval - Date.now()
    if (wait > 0) await sleep(wait)
    if (signal?.aborted) throw abortError()
    queue.last = Date.now()
    return task()
  })
  // Keep the chain going even if this request fails.
  queue.tail = run.catch(() => {})
  return run
}

async function request(pathOrUrl, { signal, method = 'GET', body } = {}) {
  const url = pathOrUrl.startsWith('http') ? pathOrUrl : BASE_URL + pathOrUrl
  const path = new URL(url).pathname

  return schedule(
    path,
    async () => {
      let response
      try {
        const options = { method, headers: { Accept: 'application/json' }, signal }
        if (body !== undefined) {
          options.headers['Content-Type'] = 'application/json'
          options.body = JSON.stringify(body)
        }
        response = await fetch(url, options)
      } catch (err) {
        if (err.name === 'AbortError') throw err
        throw new ScryfallError('Could not reach Scryfall. Check your internet connection.')
      }

      let data = null
      try {
        data = await response.json()
      } catch {
        // Some failures (for example a proxy error page) are not JSON.
      }

      if (!response.ok) {
        if (response.status === 429) {
          throw new ScryfallError('Too many requests to Scryfall. Wait 30 seconds and try again.', {
            status: 429,
            code: 'rate_limited',
          })
        }
        throw new ScryfallError(data?.details || `Scryfall returned an error (${response.status}).`, {
          status: response.status,
          code: data?.code || '',
          details: data?.details || '',
        })
      }
      return data
    },
    signal,
  )
}

// Up to 20 card names that start with or contain the text.
export async function autocomplete(query, { signal } = {}) {
  const q = query.trim()
  if (q.length < 2) return []
  const body = await request(`/cards/autocomplete?q=${encodeURIComponent(q)}`, { signal })
  return body?.data ?? []
}

// One result per card (not per printing), English only.
// Accepts plain names and full Scryfall query syntax.
// Returns { cards, totalCards, nextPage } where nextPage is a URL or null.
export async function searchCards(query, { signal } = {}) {
  const q = query.trim()
  if (!q) return { cards: [], totalCards: 0, nextPage: null }
  const params = new URLSearchParams({
    q: `(${q}) lang:en`,
    unique: 'cards',
    order: 'name',
  })
  return fetchSearchPage(`/cards/search?${params}`, { signal })
}

// Follows a nextPage URL returned by searchCards.
export async function fetchSearchPage(url, { signal } = {}) {
  try {
    const body = await request(url, { signal })
    return {
      cards: body.data ?? [],
      totalCards: body.total_cards ?? 0,
      nextPage: body.has_more ? body.next_page : null,
    }
  } catch (err) {
    // Scryfall answers 404 when a search matches nothing.
    if (err instanceof ScryfallError && err.status === 404) {
      return { cards: [], totalCards: 0, nextPage: null }
    }
    throw err
  }
}

// One printing by its Scryfall id.
export async function getCard(id, { signal } = {}) {
  return request(`/cards/${encodeURIComponent(id)}`, { signal })
}

// All English printings of a card, newest first.
// Returns the same shape as searchCards.
export async function searchPrints(card, { signal } = {}) {
  const oracleId = card.oracle_id ?? card.card_faces?.[0]?.oracle_id
  if (!oracleId) {
    // Very rare (for example some reversible cards); use Scryfall's own link.
    return fetchSearchPage(card.prints_search_uri, { signal })
  }
  const params = new URLSearchParams({
    q: `oracleid:${oracleId} lang:en`,
    unique: 'prints',
    order: 'released',
    dir: 'desc',
  })
  return fetchSearchPage(`/cards/search?${params}`, { signal })
}

const COLLECTION_BATCH = 75

function identifierFor(item) {
  if (item.set && item.collectorNumber) return { set: item.set, collector_number: item.collectorNumber }
  if (item.set) return { name: item.name, set: item.set }
  return { name: item.name }
}

const norm = (s) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').trim()

// Keys a found card can be matched by: its full name, each face name,
// and set + collector number.
function keysForCard(card) {
  const keys = [`name:${norm(card.name)}`, `cn:${card.set}:${card.collector_number.toLowerCase()}`]
  for (const face of card.card_faces ?? []) keys.push(`name:${norm(face.name)}`)
  return keys.flatMap((k) => (k.startsWith('name:') ? [k, `${k}|${card.set}`] : [k]))
}

function keyForItem(item) {
  if (item.set && item.collectorNumber) return `cn:${item.set}:${item.collectorNumber.toLowerCase()}`
  if (item.set) return `name:${norm(item.name)}|${item.set}`
  return `name:${norm(item.name)}`
}

// Looks up many cards at once with POST /cards/collection (75 per request).
// `items` come from parseCardList. Returns { found: [{ item, card }], missing: [item] }
// in the same order as `items`. Names alone give the newest printing.
export async function lookupCards(items, { signal, onProgress } = {}) {
  const byKey = new Map()
  for (let i = 0; i < items.length; i += COLLECTION_BATCH) {
    const batch = items.slice(i, i + COLLECTION_BATCH)
    const body = await request('/cards/collection', {
      signal,
      method: 'POST',
      body: { identifiers: batch.map(identifierFor) },
    })
    for (const card of body.data ?? []) {
      for (const key of keysForCard(card)) if (!byKey.has(key)) byKey.set(key, card)
    }
    onProgress?.(Math.min(i + COLLECTION_BATCH, items.length), items.length)
  }

  const found = []
  const missing = []
  for (const item of items) {
    const card = byKey.get(keyForItem(item))
    if (card) found.push({ item, card })
    else missing.push(item)
  }
  return { found, missing }
}

// Fetches printings by Scryfall id with POST /cards/collection (75 per request).
// Calls onBatch(cards) as each batch arrives. Ids Scryfall doesn't know are
// simply left out of the results.
export async function getCardsByIds(ids, { signal, onBatch } = {}) {
  const cards = []
  for (let i = 0; i < ids.length; i += COLLECTION_BATCH) {
    const batch = ids.slice(i, i + COLLECTION_BATCH)
    const body = await request('/cards/collection', {
      signal,
      method: 'POST',
      body: { identifiers: batch.map((id) => ({ id })) },
    })
    const data = body.data ?? []
    cards.push(...data)
    onBatch?.(data, batch)
  }
  return cards
}

// Best guess for a misspelled name, or null. Uses /cards/named?fuzzy=.
export async function fuzzyName(name, { signal } = {}) {
  try {
    return await request(`/cards/named?fuzzy=${encodeURIComponent(name)}`, { signal })
  } catch (err) {
    if (err instanceof ScryfallError && err.status === 404) return null
    throw err
  }
}

// ---------- Sets ----------

let setsCache = null

// All sets that have cards, newest first. Cached for the session.
export async function getSets({ signal } = {}) {
  if (setsCache) return setsCache
  const body = await request('/sets', { signal })
  setsCache = (body.data ?? [])
    .filter((s) => s.card_count > 0)
    .sort((a, b) => (b.released_at ?? '').localeCompare(a.released_at ?? ''))
  return setsCache
}

// Every English card in a set, in collector number order.
// Calls onProgress(loaded, total) after each page of up to 175 cards.
export async function getAllSetCards(setCode, { signal, onProgress } = {}) {
  const params = new URLSearchParams({
    q: `e:${setCode} lang:en`,
    unique: 'prints',
    order: 'set',
    dir: 'asc',
    include_extras: 'true',
    include_variations: 'true',
  })
  const cards = []
  let page = await fetchSearchPage(`/cards/search?${params}`, { signal })
  cards.push(...page.cards)
  onProgress?.(cards.length, page.totalCards)
  while (page.nextPage) {
    page = await fetchSearchPage(page.nextPage, { signal })
    cards.push(...page.cards)
    onProgress?.(cards.length, page.totalCards)
  }
  return cards
}

// True for cards numbered within the set's printed size (for example 1–281),
// which leaves out extras such as borderless, showcase and extended-art versions.
export function isMainSetCard(card, set) {
  if (!set.printed_size) return true
  const number = Number.parseInt(card.collector_number, 10)
  return Number.isFinite(number) && number >= 1 && number <= set.printed_size
}

// Keeps the first printing of each card (by Oracle id, else name).
// With cards in collector-number order, that is the regular version.
export function onePrintingPerCard(cards) {
  const seen = new Set()
  return cards.filter((card) => {
    const key = card.oracle_id ?? card.card_faces?.[0]?.oracle_id ?? card.name.toLowerCase()
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}
