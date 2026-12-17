import { useMemo } from 'react'
import { findGrid, sheetCount, toPages, toSpreads } from '../utils/binderPages.js'
import CardTile from './CardTile.jsx'

// Shows the collection, in its current order, split into binder pages.
// Only a preview: nothing about the list changes. `isMatch(entry)` is set
// while the filter is used; cards that don't match are dimmed.
export default function BinderPreview({ entries, gridId, spreads, isMatch, onOpen, onRemove }) {
  const grid = findGrid(gridId)
  const perPage = grid.cols * grid.rows
  const pages = useMemo(() => toPages(entries, perPage), [entries, perPage])

  const matchPages = isMatch
    ? pages.filter((page) => page.slots.some((entry) => entry && isMatch(entry))).map((page) => page.number)
    : null

  const pageProps = { grid, isMatch, onOpen, onRemove }

  return (
    <div className="flex min-w-0 flex-col gap-4 overflow-x-auto pb-1" data-testid="binder-preview">
      <p className="text-sm text-base-content/70" data-testid="binder-summary">
        {pages.length} {pages.length === 1 ? 'page' : 'pages'} of {perPage} ({sheetCount(pages.length)}{' '}
        {sheetCount(pages.length) === 1 ? 'sheet' : 'sheets'}, front and back)
        {matchPages &&
          (matchPages.length === 0
            ? ' · no matches'
            : ` · matches on ${matchPages.length === 1 ? 'page' : 'pages'} ${matchPages.join(', ')}`)}
      </p>

      {spreads ? (
        <div className="flex flex-col gap-6">
          {toSpreads(pages).map(([left, right]) => (
            <div
              key={(left ?? right).number}
              className="flex w-fit flex-wrap gap-1 rounded-box bg-base-300 p-1.5"
              data-testid="binder-spread"
            >
              {left ? <Page page={left} side="left" {...pageProps} /> : <InsideCover grid={grid} />}
              {right ? <Page page={right} side="right" {...pageProps} /> : <InsideCover grid={grid} back />}
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-wrap gap-4">
          {pages.map((page) => (
            <Page key={page.number} page={page} {...pageProps} />
          ))}
        </div>
      )}
    </div>
  )
}

function gridStyle(grid) {
  return { gridTemplateColumns: `repeat(${grid.cols}, var(--card-size, 150px))` }
}

function Page({ page, side, grid, isMatch, onOpen, onRemove }) {
  const rounded = side === 'left' ? 'rounded-l-box rounded-r-sm' : side === 'right' ? 'rounded-r-box rounded-l-sm' : 'rounded-box'
  return (
    <section
      className={`flex shrink-0 flex-col gap-2 bg-base-200 p-3 ${side ? '' : 'shadow-sm'} ${rounded}`}
      aria-label={`Page ${page.number}`}
      data-testid="binder-page"
    >
      <ul className="grid gap-2" style={gridStyle(grid)}>
        {page.slots.map((entry, i) =>
          entry ? (
            <li
              key={entry.id}
              className={isMatch && !isMatch(entry) ? 'opacity-20 transition' : 'transition'}
              data-testid="binder-slot"
            >
              <CardTile entry={entry} onOpen={() => onOpen(entry)} onRemove={() => onRemove(entry)} />
            </li>
          ) : (
            <li key={`empty-${i}`} data-testid="binder-empty-slot">
              <div className="aspect-[488/680] w-full rounded-lg border border-dashed border-base-content/20" />
            </li>
          ),
        )}
      </ul>
      <p className={`mt-auto text-xs text-base-content/60 ${side === 'left' ? 'text-left' : side === 'right' ? 'text-right' : 'text-center'}`}>
        Page {page.number}
      </p>
    </section>
  )
}

// The empty side of a spread: the inside of the front cover next to page 1,
// or the inside of the back cover after the last page.
function InsideCover({ grid, back = false }) {
  return (
    <div
      className={`flex shrink-0 flex-col gap-2 p-3 ${back ? 'rounded-r-box rounded-l-sm' : 'rounded-l-box rounded-r-sm'} bg-base-300`}
      aria-hidden="true"
    >
      <div className="grid gap-2 invisible" style={gridStyle(grid)}>
        {Array.from({ length: grid.cols }, (_, i) => (
          <div key={i} className="h-px" />
        ))}
      </div>
      <p className="flex grow items-center justify-center text-xs text-base-content/40">
        {back ? 'Inside back cover' : 'Inside front cover'}
      </p>
    </div>
  )
}
