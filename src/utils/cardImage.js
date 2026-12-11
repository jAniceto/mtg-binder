// Returns the image URLs for a Scryfall card object.
// Double-faced cards keep their images on each face instead of the card,
// so fall back to the front face.
export function getImageUris(card) {
  return card?.image_uris ?? card?.card_faces?.[0]?.image_uris ?? null
}

export function getImage(card, size = 'normal') {
  return getImageUris(card)?.[size] ?? null
}
