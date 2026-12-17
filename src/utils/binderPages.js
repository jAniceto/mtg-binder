// Binder preview helpers. The collection stays one list; these only split it
// into pages for showing it as a binder would hold it.

// Pocket layouts offered in the preview, as columns × rows.
export const BINDER_GRIDS = [
  { id: '2x2', cols: 2, rows: 2 },
  { id: '3x3', cols: 3, rows: 3 },
  { id: '3x4', cols: 3, rows: 4 },
  { id: '4x3', cols: 4, rows: 3 },
  { id: '4x4', cols: 4, rows: 4 },
]
export const BINDER_GRID_DEFAULT = '3x3'

export function findGrid(id) {
  return BINDER_GRIDS.find((g) => g.id === id) ?? BINDER_GRIDS.find((g) => g.id === BINDER_GRID_DEFAULT)
}

// Splits items into pages of `perPage` slots. The last page is padded with
// null (empty pockets). An empty list still gives one empty page.
export function toPages(items, perPage) {
  const count = Math.max(1, Math.ceil(items.length / perPage))
  const pages = []
  for (let p = 0; p < count; p++) {
    const slots = items.slice(p * perPage, (p + 1) * perPage)
    while (slots.length < perPage) slots.push(null)
    pages.push({ number: p + 1, slots })
  }
  return pages
}

// Groups pages the way an open binder shows them: page 1 alone on the right
// (the inside of the front cover is on its left), then 2-3, 4-5, ...
// Each spread is [left, right]; a missing side is null.
export function toSpreads(pages) {
  if (pages.length === 0) return []
  const spreads = [[null, pages[0]]]
  for (let i = 1; i < pages.length; i += 2) spreads.push([pages[i], pages[i + 1] ?? null])
  return spreads
}

// Plastic sheets needed: each sheet holds two pages (front and back).
export function sheetCount(pageCount) {
  return Math.ceil(pageCount / 2)
}
