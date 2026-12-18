// Share links: a whole collection packed into the address, after "#share=".
// Nothing is sent to a server. The part after "#" never leaves the browser,
// so the link only needs the app itself (for example on GitHub Pages).
//
// What goes in the link, in custom order: each card's set code and
// collector number, plus the collection name, its sort view and
// (optionally) notes. Card details and images are looked up on Scryfall
// when the link is opened.
//
// Format before compressing (JSON):
//   { v: 1, n: "Name", s: "custom", c: "cmm 410 411*2|2xm 141", t: { "3": "note" } }
//   c: groups separated by "|", each "set num num ...", "num*4" = 4 copies in a row.
//   t: notes by position in the list (only when notes are included).
// The JSON is compressed with deflate (built into browsers) and written as base64url.

export const SHARE_PREFIX = '#share='
const VERSION = 1
const MAX_NAME = 100

export class ShareError extends Error {
  constructor(message) {
    super(message)
    this.name = 'ShareError'
  }
}

// ---------- Cards <-> compact text ----------

export function packCards(entries) {
  const groups = []
  let current = null
  let i = 0
  while (i < entries.length) {
    const { card, scryfallId } = entries[i]
    let count = 1
    while (i + count < entries.length && entries[i + count].scryfallId === scryfallId) count += 1
    const set = card.set.toLowerCase()
    if (!current || current.set !== set) {
      current = { set, numbers: [] }
      groups.push(current)
    }
    current.numbers.push(count > 1 ? `${card.collectorNumber}*${count}` : card.collectorNumber)
    i += count
  }
  return groups.map((g) => [g.set, ...g.numbers].join(' ')).join('|')
}

// Returns [{ set, collectorNumber }] in order, one per card.
export function unpackCards(text) {
  const cards = []
  if (!text) return cards
  for (const group of text.split('|')) {
    const [set, ...numbers] = group.split(' ').filter(Boolean)
    if (!set || !/^[a-z0-9]{2,8}$/.test(set) || numbers.length === 0) throw new ShareError('This share link is damaged.')
    for (const token of numbers) {
      const match = /^(.+?)(?:\*(\d+))?$/.exec(token)
      const count = match[2] ? Number(match[2]) : 1
      if (count < 1 || count > 1000) throw new ShareError('This share link is damaged.')
      for (let n = 0; n < count; n += 1) cards.push({ set, collectorNumber: match[1] })
    }
  }
  return cards
}

// ---------- base64url + deflate ----------

function toBase64Url(bytes) {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(text) {
  const base64 = text.replace(/-/g, '+').replace(/_/g, '/')
  const binary = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4))
  return Uint8Array.from(binary, (c) => c.charCodeAt(0))
}

async function transform(bytes, stream) {
  const result = await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer()
  return new Uint8Array(result)
}

const deflate = (bytes) => transform(bytes, new CompressionStream('deflate-raw'))
const inflate = (bytes) => transform(bytes, new DecompressionStream('deflate-raw'))

// ---------- Collection <-> link ----------

// Returns the part after "#share=" for a collection.
export async function encodeShare(collection, { includeNotes = true } = {}) {
  const data = { v: VERSION, n: collection.name.slice(0, MAX_NAME), c: packCards(collection.entries) }
  if (collection.sortBy && collection.sortBy !== 'custom') data.s = collection.sortBy
  if (includeNotes) {
    const notes = {}
    collection.entries.forEach((e, i) => {
      if (e.note?.trim()) notes[i] = e.note
    })
    if (Object.keys(notes).length) data.t = notes
  }
  const bytes = await deflate(new TextEncoder().encode(JSON.stringify(data)))
  return toBase64Url(bytes)
}

export async function buildShareUrl(collection, options) {
  const { origin, pathname, search } = window.location
  return `${origin}${pathname}${search}${SHARE_PREFIX}${await encodeShare(collection, options)}`
}

// Reads the part after "#share=".
// Returns { name, sortBy, cards: [{ set, collectorNumber, note }] } or throws ShareError.
export async function decodeShare(code) {
  let data
  try {
    const bytes = await inflate(fromBase64Url(code.trim()))
    data = JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    throw new ShareError("This share link is damaged or incomplete. Ask for the link again, and make sure it's copied whole.")
  }
  if (!data || typeof data !== 'object' || typeof data.c !== 'string') throw new ShareError('This share link is damaged.')
  if (data.v > VERSION) throw new ShareError('This link was made by a newer version of MtG Binder. Update the app and try again.')

  const cards = unpackCards(data.c).map((card, i) => {
    const note = data.t && typeof data.t[i] === 'string' ? data.t[i] : ''
    return { ...card, note }
  })
  const name = typeof data.n === 'string' && data.n.trim() ? data.n.trim().slice(0, MAX_NAME) : 'Shared collection'
  return { name, sortBy: typeof data.s === 'string' ? data.s : 'custom', cards }
}

// The share code in the current address, or null.
export function shareCodeFromLocation(location = window.location) {
  return location.hash.startsWith(SHARE_PREFIX) ? location.hash.slice(SHARE_PREFIX.length) : null
}

// Removes "#share=..." from the address without reloading.
export function clearShareFromLocation() {
  const { pathname, search } = window.location
  window.history.replaceState(null, '', pathname + search)
}
