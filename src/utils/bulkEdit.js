// Helpers for the "Bulk edit" dialog, which shows a collection as a text list
// and turns the edited list back into entries.

const printingKey = (set, collectorNumber) => `${set}:${collectorNumber}`.toLowerCase()

// One line per card in custom order. Copies of the same printing that sit
// next to each other share a line, like "4 Lightning Bolt (2XM) 141".
export function entriesToText(entries) {
  const lines = []
  let i = 0
  while (i < entries.length) {
    const { scryfallId, card } = entries[i]
    let count = 1
    while (i + count < entries.length && entries[i + count].scryfallId === scryfallId) count += 1
    const prefix = count > 1 ? `${count} ` : ''
    lines.push(`${prefix}${card.name} (${card.set.toUpperCase()}) ${card.collectorNumber}`)
    i += count
  }
  return lines.join('\n')
}

// Matches parsed lines (from parseCardList) to the collection's entries.
// A line with set + number reuses existing entries of that printing, in
// custom order, so their notes are kept. Extra copies of a printing that is
// already in the collection reuse its card data. Everything else needs a
// Scryfall lookup.
// Returns { slots, toLookUp, removed }:
//   slots: in list order, { keep: entry } | { copy: { scryfallId, card } } | { lookup: item }
//   toLookUp: the items to look up (each once, with its count)
//   removed: entries no line matched, in custom order
export function matchLines(items, entries) {
  const pool = new Map() // printing key -> unused entries, in custom order
  const firstOf = new Map() // printing key -> an entry of that printing
  for (const entry of entries) {
    const key = printingKey(entry.card.set, entry.card.collectorNumber)
    if (!pool.has(key)) {
      pool.set(key, [])
      firstOf.set(key, entry)
    }
    pool.get(key).push(entry)
  }

  const slots = []
  const toLookUp = []
  const used = new Set()
  for (const item of items) {
    const key = item.set && item.collectorNumber ? printingKey(item.set, item.collectorNumber) : null
    const queue = key && pool.get(key)
    if (!queue) {
      slots.push({ lookup: item })
      toLookUp.push(item)
      continue
    }
    const sample = firstOf.get(key)
    for (let n = 0; n < item.count; n += 1) {
      const entry = queue.shift()
      if (entry) {
        used.add(entry.id)
        slots.push({ keep: entry })
      } else {
        slots.push({ copy: { scryfallId: sample.scryfallId, card: sample.card } })
      }
    }
  }

  const removed = entries.filter((e) => !used.has(e.id))
  return { slots, toLookUp, removed }
}

// Builds the new entries list. `printingFor(item)` gives { scryfallId, card }
// for a looked-up item, or null to leave it out. `makeEntry({ scryfallId, card })`
// creates a new entry.
export function buildEntries(slots, printingFor, makeEntry) {
  const result = []
  for (const slot of slots) {
    if (slot.keep) result.push(slot.keep)
    else if (slot.copy) result.push(makeEntry(slot.copy))
    else {
      const found = printingFor(slot.lookup)
      if (!found) continue
      for (let n = 0; n < slot.lookup.count; n += 1) result.push(makeEntry(found))
    }
  }
  return result
}

// Whether the kept entries are in a different order than before.
export function orderChanged(oldEntries, newEntries) {
  const kept = new Set(newEntries.map((e) => e.id))
  const before = oldEntries.filter((e) => kept.has(e.id)).map((e) => e.id)
  const wasThere = new Set(before)
  const after = newEntries.filter((e) => wasThere.has(e.id)).map((e) => e.id)
  return before.some((id, i) => id !== after[i])
}
