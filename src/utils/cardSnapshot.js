import { getImage } from './cardImage.js'

// The card fields we keep in a collection entry. Storing a snapshot means
// a collection can be shown without calling Scryfall again.
export function toCardSnapshot(card) {
  return {
    name: card.name,
    set: card.set,
    setName: card.set_name,
    collectorNumber: card.collector_number,
    rarity: card.rarity,
    releasedAt: card.released_at,
    imageSmall: getImage(card, 'small'),
    imageNormal: getImage(card, 'normal'),
    scryfallUri: card.scryfall_uri,
  }
}
