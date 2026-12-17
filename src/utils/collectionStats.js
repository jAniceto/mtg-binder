import { pickPrice } from './price.js'

// Numbers for the Stats view. Counts come from the snapshot saved with each
// entry (rarity, set) where possible; colors, types and mana values need the
// full Scryfall card (`cardsById`, fetched by CollectionView), so cards that
// haven't loaded yet are left out of those and counted in `missingCards`.

export const RARITIES = [
  { id: 'mythic', label: 'Mythic' },
  { id: 'rare', label: 'Rare' },
  { id: 'uncommon', label: 'Uncommon' },
  { id: 'common', label: 'Common' },
  { id: 'special', label: 'Special' }, // special, bonus and anything else
]

export const COLORS = [
  { id: 'W', label: 'White' },
  { id: 'U', label: 'Blue' },
  { id: 'B', label: 'Black' },
  { id: 'R', label: 'Red' },
  { id: 'G', label: 'Green' },
  { id: 'multi', label: 'Multicolor' },
  { id: 'colorless', label: 'Colorless' },
]

export const TYPES = ['Creature', 'Instant', 'Sorcery', 'Artifact', 'Enchantment', 'Planeswalker', 'Battle', 'Land']

export const CURVE_LABELS = ['0', '1', '2', '3', '4', '5', '6', '7+']

// The front face's type line (double-faced cards are counted by their front).
function frontTypeLine(card) {
  return (card.type_line || card.card_faces?.[0]?.type_line || '').split(' // ')[0]
}

function cardColors(card) {
  if (card.colors) return card.colors
  return card.card_faces?.[0]?.colors || []
}

function colorGroup(card) {
  const colors = cardColors(card)
  if (colors.length === 0) return 'colorless'
  if (colors.length > 1) return 'multi'
  return colors[0]
}

function count(map, key) {
  map.set(key, (map.get(key) || 0) + 1)
}

export function computeStats(entries, cardsById, currency, { topCount = 5 } = {}) {
  const rarity = new Map(RARITIES.map((r) => [r.id, 0]))
  const colors = new Map(COLORS.map((c) => [c.id, 0]))
  const types = new Map(TYPES.map((t) => [t, 0]))
  const curve = CURVE_LABELS.map(() => 0)
  const sets = new Map() // set code -> { code, name, count }
  const names = new Set()
  const priced = []
  let value = 0
  let unpriced = 0
  let missingCards = 0
  let lands = 0

  for (const entry of entries) {
    const snap = entry.card
    names.add(snap.name)
    count(rarity, rarity.has(snap.rarity) && snap.rarity !== 'special' ? snap.rarity : 'special')
    const set = sets.get(snap.set) || { code: snap.set, name: snap.setName, count: 0 }
    set.count += 1
    sets.set(snap.set, set)

    const card = cardsById.get(entry.scryfallId)
    if (!card) {
      missingCards += 1
      unpriced += 1
      continue
    }

    const amount = pickPrice(card, currency).amount
    if (amount == null || Number.isNaN(amount)) unpriced += 1
    else {
      value += amount
      priced.push({ entry, amount })
    }

    const typeLine = frontTypeLine(card)
    for (const type of TYPES) if (typeLine.includes(type)) count(types, type)

    // Lands have no color or mana value worth charting.
    if (typeLine.includes('Land')) {
      lands += 1
      continue
    }
    count(colors, colorGroup(card))
    const cmc = Math.floor(card.cmc ?? 0)
    curve[Math.min(cmc, 7)] += 1
  }

  priced.sort((a, b) => b.amount - a.amount || a.entry.card.name.localeCompare(b.entry.card.name))

  return {
    cards: entries.length,
    unique: names.size,
    setCount: sets.size,
    value,
    unpriced,
    missingCards,
    lands,
    rarity: RARITIES.map((r) => ({ ...r, count: rarity.get(r.id) })).filter((r) => r.id !== 'special' || r.count > 0),
    colors: COLORS.map((c) => ({ ...c, count: colors.get(c.id) })),
    types: TYPES.map((t) => ({ id: t, label: t, count: types.get(t) })).filter((t) => t.count > 0 || t.id !== 'Battle'),
    curve: CURVE_LABELS.map((label, i) => ({ label, count: curve[i] })),
    topSets: [...sets.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, topCount),
    mostValuable: priced.slice(0, topCount),
  }
}
