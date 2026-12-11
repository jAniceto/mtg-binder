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

async function request(pathOrUrl, { signal } = {}) {
  const url = pathOrUrl.startsWith('http') ? pathOrUrl : BASE_URL + pathOrUrl
  const path = new URL(url).pathname

  return schedule(
    path,
    async () => {
      let response
      try {
        response = await fetch(url, { headers: { Accept: 'application/json' }, signal })
      } catch (err) {
        if (err.name === 'AbortError') throw err
        throw new ScryfallError('Could not reach Scryfall. Check your internet connection.')
      }

      let body = null
      try {
        body = await response.json()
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
        throw new ScryfallError(body?.details || `Scryfall returned an error (${response.status}).`, {
          status: response.status,
          code: body?.code || '',
          details: body?.details || '',
        })
      }
      return body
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
