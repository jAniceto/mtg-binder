// Picks the price to show from a Scryfall card's `prices` and `purchase_uris`.
// We don't track foils, so the regular price comes first; a foil or etched
// price is only used when the printing has no regular one (foil-only cards).
const SOURCES = {
  eur: { fields: [['eur', ''], ['eur_foil', 'foil']], shop: 'cardmarket', shopName: 'Cardmarket' },
  usd: {
    fields: [['usd', ''], ['usd_foil', 'foil'], ['usd_etched', 'etched']],
    shop: 'tcgplayer',
    shopName: 'TCGplayer',
  },
  tix: { fields: [['tix', '']], shop: 'cardhoarder', shopName: 'Cardhoarder' },
}

// Returns { amount, text, finish, shopName, shopUrl }; amount and text are
// null when Scryfall has no price for this printing in that currency.
export function pickPrice(card, currency) {
  const source = SOURCES[currency] || SOURCES.eur
  const prices = card?.prices || {}
  let amount = null
  let finish = ''
  for (const [field, label] of source.fields) {
    if (prices[field]) {
      amount = Number(prices[field])
      finish = label
      break
    }
  }
  return {
    amount,
    text: amount == null || Number.isNaN(amount) ? null : formatPrice(amount, currency),
    finish,
    shopName: source.shopName,
    shopUrl: card?.purchase_uris?.[source.shop] || '',
  }
}

export function formatPrice(amount, currency) {
  if (currency === 'tix') return `${amount.toFixed(2)} tix`
  return new Intl.NumberFormat('en', { style: 'currency', currency: currency.toUpperCase() }).format(amount)
}
