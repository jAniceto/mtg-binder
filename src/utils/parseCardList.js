// Parses a pasted card list, one card per line. Accepted forms:
//   Lightning Bolt
//   4 Lightning Bolt        4x Lightning Bolt
//   1 Sol Ring (CMM) 410    (set code and collector number, as in Arena/Moxfield exports)
//   1 Sol Ring (CMM)        (newest printing in that set)
// Blank lines, comments (// or #) and section headers such as "Sideboard" are skipped.
// Returns { items: [{ line, count, name, set, collectorNumber }], skipped: [lines] }

const MAX_COUNT = 100
const HEADERS = /^(deck|main ?deck|sideboard|commander|companion|maybeboard|considering|tokens?)\s*:?\s*(\(\d+\))?$/i
const LINE = /^(?:(\d+)\s*x?\s+)?(.+?)(?:\s+\(([a-z0-9]{2,6})\)(?:\s+([a-z0-9-★†]+))?)?$/i

export function parseCardList(text) {
  const items = []
  const skipped = []

  for (const raw of text.split(/\r?\n/)) {
    // Drop foil/etched markers like *F* and surrounding spaces.
    const line = raw.replace(/\*[a-z]+\*/gi, '').trim()
    if (!line || line.startsWith('//') || line.startsWith('#') || HEADERS.test(line)) continue

    const match = LINE.exec(line)
    if (!match) {
      skipped.push(raw.trim())
      continue
    }
    const [, count, name, set, collectorNumber] = match
    const n = count ? Number(count) : 1
    if (n < 1 || n > MAX_COUNT) {
      skipped.push(raw.trim())
      continue
    }
    items.push({
      line: raw.trim(),
      count: n,
      name: name.trim(),
      set: set ? set.toLowerCase() : null,
      collectorNumber: collectorNumber ?? null,
    })
  }
  return { items, skipped }
}
