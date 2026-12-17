import { pickPrice } from './price.js'

// The columns the table view can show, in the order they appear. `value`
// returns the cell text. It gets the collection entry, the full Scryfall card
// (only for columns marked `needsCard`, which is null until it has loaded) and
// { currency }. `wide` columns wrap their text, within those widths.
// Columns without `needsCard` use only the snapshot saved in the collection.

// A field of a card, or of each face of a double-faced card joined with " // ".
function faceField(card, key) {
  if (card[key] != null && card[key] !== '') return String(card[key])
  const faces = (card.card_faces || []).map((face) => face[key]).filter((v) => v != null && v !== '')
  return faces.join(' // ')
}

function powerToughness(card) {
  const one = (c) => {
    if (c.power != null || c.toughness != null) return `${c.power ?? '?'}/${c.toughness ?? '?'}`
    if (c.loyalty != null) return `Loyalty ${c.loyalty}`
    if (c.defense != null) return `Defense ${c.defense}`
    return ''
  }
  const own = one(card)
  if (own) return own
  return (card.card_faces || []).map(one).filter(Boolean).join(' // ')
}

const COLOR_NAMES = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green' }

function colors(card) {
  const list = card.colors ?? [...new Set((card.card_faces || []).flatMap((f) => f.colors || []))]
  if (!list.length) return 'Colorless'
  return ['W', 'U', 'B', 'R', 'G']
    .filter((c) => list.includes(c))
    .map((c) => COLOR_NAMES[c])
    .join(', ')
}

const capitalize = (text) => (text ? text[0].toUpperCase() + text.slice(1) : '')

export const TABLE_COLUMNS = [
  { id: 'name', label: 'Name', value: (entry) => entry.card.name },
  { id: 'set', label: 'Set', value: (entry) => `${entry.card.setName} (${entry.card.set.toUpperCase()})` },
  { id: 'number', label: 'Number', align: 'right', value: (entry) => entry.card.collectorNumber },
  { id: 'rarity', label: 'Rarity', value: (entry) => capitalize(entry.card.rarity) },
  { id: 'released', label: 'Release date', value: (entry) => entry.card.releasedAt || '' },
  { id: 'mana', label: 'Mana cost', needsCard: true, value: (entry, card) => faceField(card, 'mana_cost') },
  { id: 'colors', label: 'Colors', needsCard: true, value: (entry, card) => colors(card) },
  {
    id: 'type',
    label: 'Type',
    wide: 'min-w-40 max-w-xs',
    needsCard: true,
    value: (entry, card) => faceField(card, 'type_line'),
  },
  {
    id: 'flavor',
    label: 'Flavor text',
    wide: 'min-w-64 max-w-md',
    needsCard: true,
    value: (entry, card) => faceField(card, 'flavor_text'),
  },
  { id: 'pt', label: 'Power / toughness', needsCard: true, value: (entry, card) => powerToughness(card) },
  {
    id: 'price',
    label: 'Price',
    align: 'right',
    needsCard: true,
    value: (entry, card, { currency }) => {
      const price = pickPrice(card, currency)
      if (!price.text) return ''
      return price.finish ? `${price.text} (${price.finish})` : price.text
    },
  },
  { id: 'note', label: 'Note', wide: 'min-w-32 max-w-xs', value: (entry) => entry.note || '' },
]

export const COLUMN_IDS = TABLE_COLUMNS.map((c) => c.id)
export const DEFAULT_COLUMNS = ['name', 'set', 'number', 'rarity', 'type', 'price', 'note']

// The chosen columns in table order, whatever order they were picked in.
export function visibleColumns(ids) {
  return TABLE_COLUMNS.filter((c) => ids.includes(c.id))
}
