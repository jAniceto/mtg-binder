import { useRef, useState } from 'react'
import { useEscapeKey } from '../hooks/useEscapeKey.js'
import { fuzzyName, lookupCards } from '../api/scryfall.js'
import { newEntry } from '../state/reducer.js'
import { useCollections } from '../state/useCollections.js'
import { buildEntries, entriesToText, matchLines, orderChanged } from '../utils/bulkEdit.js'
import { toCardSnapshot } from '../utils/cardSnapshot.js'
import { parseCardList } from '../utils/parseCardList.js'

const MAX_LOOKUPS = 500
const MAX_FUZZY = 20 // Typo guesses cost one slow request each.

const plural = (n, word, suffix = 's') => `${n} ${word}${n === 1 ? '' : suffix}`

// Modal that shows the active collection as a text list, in custom order.
// Lines can be added, removed or moved; Save applies it all at once.
export default function BulkEditDialog({ onClose, onDone }) {
  useEscapeKey(cancel)
  const { dispatch, activeCollection } = useCollections()
  const [before] = useState(() => activeCollection.entries)
  const [text, setText] = useState(() => entriesToText(before))
  const [phase, setPhase] = useState('edit') // 'edit' | 'working' | 'review'
  const [progress, setProgress] = useState('')
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null) // { match, found, guesses, missing, skipped }
  const [acceptGuess, setAcceptGuess] = useState({}) // index -> boolean
  const controllerRef = useRef(null)

  const parsed = parseCardList(text)

  async function review() {
    setError(null)
    const match = matchLines(parsed.items, before)
    if (match.toLookUp.length > MAX_LOOKUPS) {
      setError(`That's ${match.toLookUp.length} new lines. Add up to ${MAX_LOOKUPS} at a time.`)
      return
    }
    const controller = new AbortController()
    controllerRef.current = controller
    setPhase('working')
    try {
      let found = []
      let missing = []
      if (match.toLookUp.length > 0) {
        setProgress('Looking up cards…')
        ;({ found, missing } = await lookupCards(match.toLookUp, {
          signal: controller.signal,
          onProgress: (done, total) => setProgress(`Looking up cards… ${done} of ${total}`),
        }))
      }

      // Try to fix typos for names that weren't found.
      const guesses = []
      const stillMissing = []
      const toGuess = missing.filter((m) => !m.collectorNumber).slice(0, MAX_FUZZY)
      let checked = 0
      for (const item of missing) {
        if (!toGuess.includes(item)) {
          stillMissing.push(item)
          continue
        }
        checked += 1
        setProgress(`Checking spelling… ${checked} of ${toGuess.length}`)
        const card = await fuzzyName(item.name, { signal: controller.signal })
        if (card) guesses.push({ item, card })
        else stillMissing.push(item)
      }

      setResult({
        match,
        found: new Map(found.map(({ item, card }) => [item, card])),
        guesses,
        missing: stillMissing,
        skipped: parsed.skipped,
      })
      setAcceptGuess(Object.fromEntries(guesses.map((_, i) => [i, true])))
      setPhase('review')
    } catch (err) {
      if (err.name === 'AbortError') return
      setError(err.message)
      setPhase('edit')
    }
  }

  function cancel() {
    controllerRef.current?.abort()
    onClose()
  }

  function backToEdit() {
    setResult(null)
    setPhase('edit')
  }

  // The Scryfall card for a looked-up line, or null if it's left out.
  function cardFor(item) {
    const card = result.found.get(item)
    if (card) return card
    const index = result.guesses.findIndex((g) => g.item === item)
    return index !== -1 && acceptGuess[index] ? result.guesses[index].card : null
  }

  let summary = null
  if (result) {
    const { slots, removed } = result.match
    const kept = slots.filter((s) => s.keep).map((s) => s.keep)
    const added = slots.reduce((n, s) => n + (s.copy ? 1 : s.lookup && cardFor(s.lookup) ? s.lookup.count : 0), 0)
    const reordered = orderChanged(before, kept)
    summary = { kept: kept.length, added, removed, reordered, changed: added > 0 || removed.length > 0 || reordered }
  }

  function save() {
    const printingFor = (item) => {
      const card = cardFor(item)
      return card && { scryfallId: card.id, card: toCardSnapshot(card) }
    }
    const entries = buildEntries(result.match.slots, printingFor, newEntry)
    dispatch({ type: 'entry/replaceAll', collectionId: activeCollection.id, entries })
    const parts = []
    if (summary.added) parts.push(`added ${plural(summary.added, 'card')}`)
    if (summary.removed.length) parts.push(`removed ${plural(summary.removed.length, 'card')}`)
    if (summary.reordered) parts.push('changed the order')
    onDone({
      message: `${activeCollection.name}: ${parts.join(', ')}.`,
      previous: before,
      collectionId: activeCollection.id,
    })
  }

  const withNotes = summary ? summary.removed.filter((e) => e.note) : []

  return (
    <dialog className="modal modal-open" aria-labelledby="bulk-title" open>
      <div className="modal-box flex max-h-[90vh] w-11/12 max-w-2xl flex-col gap-4">
        <div>
          <h3 id="bulk-title" className="text-lg font-bold">
            Bulk edit {activeCollection.name}
          </h3>
          <p className="text-sm text-base-content/60">
            <strong>{activeCollection.name}</strong>: one card per line in your custom order. Add lines like{' '}
            <code>Sol Ring</code>, <code>4 Lightning Bolt</code> or <code>1 Sol Ring (CMM) 410</code>, delete lines to
            remove cards, or move lines to reorder. Names alone get the newest English printing.
          </p>
        </div>

        {phase !== 'review' && (
          <>
            <textarea
              className="textarea h-80 w-full font-mono text-sm"
              aria-label="Card list"
              placeholder={'4 Lightning Bolt\n1 Sol Ring (CMM) 410\nCounterspell'}
              value={text}
              disabled={phase === 'working'}
              autoFocus
              spellCheck={false}
              onChange={(e) => setText(e.target.value)}
            />
            <p className="text-xs text-base-content/60">
              {plural(parsed.items.length, 'line')}
              {parsed.skipped.length > 0 && `, ${plural(parsed.skipped.length, 'line')} not understood`}
            </p>
          </>
        )}

        {phase === 'working' && (
          <div className="flex items-center gap-3 text-sm" role="status">
            <span className="loading loading-spinner loading-sm" />
            {progress}
          </div>
        )}

        {error && (
          <div role="alert" className="alert alert-error alert-soft text-sm">
            {error}
          </div>
        )}

        {phase === 'review' && summary && (
          <div className="flex flex-col gap-3 overflow-y-auto text-sm">
            <div role="status" className={`alert alert-soft ${summary.changed ? 'alert-info' : ''}`}>
              {summary.changed
                ? [
                    `Keeps ${plural(summary.kept, 'card')}`,
                    summary.added > 0 && `adds ${summary.added}`,
                    summary.removed.length > 0 && `removes ${summary.removed.length}`,
                    summary.reordered && 'changes the order',
                  ]
                    .filter(Boolean)
                    .join(', ') + '.'
                : 'No changes to save.'}
            </div>

            {withNotes.length > 0 && (
              <div role="alert" className="alert alert-warning alert-soft">
                <span>
                  {withNotes.length === 1 ? 'A removed card has a note' : `${withNotes.length} removed cards have notes`}
                  . Notes are lost when a card is removed.
                </span>
              </div>
            )}

            {result.guesses.length > 0 && (
              <fieldset className="flex flex-col gap-1">
                <legend className="mb-1 font-medium">Did you mean…</legend>
                {result.guesses.map(({ item, card }, i) => (
                  <label key={item.line + i} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      className="checkbox checkbox-sm"
                      checked={!!acceptGuess[i]}
                      onChange={(e) => setAcceptGuess((prev) => ({ ...prev, [i]: e.target.checked }))}
                    />
                    <span>
                      <span className="text-base-content/60 line-through">{item.name}</span> → {card.name}
                      {item.count > 1 && ` (×${item.count})`}
                    </span>
                  </label>
                ))}
              </fieldset>
            )}

            {result.missing.length > 0 && (
              <div>
                <p className="mb-1 font-medium">Not found, left out ({result.missing.length})</p>
                <ul className="list-inside list-disc text-base-content/70">
                  {result.missing.map((m, i) => (
                    <li key={m.line + i}>{m.line}</li>
                  ))}
                </ul>
              </div>
            )}

            {result.skipped.length > 0 && (
              <div>
                <p className="mb-1 font-medium">Lines not understood, left out ({result.skipped.length})</p>
                <ul className="list-inside list-disc text-base-content/70">
                  {result.skipped.map((line, i) => (
                    <li key={line + i}>{line}</li>
                  ))}
                </ul>
              </div>
            )}

            {summary.removed.length > 0 && (
              <div>
                <p className="mb-1 font-medium">Removed ({summary.removed.length})</p>
                <ul className="list-inside list-disc text-base-content/70">
                  {summary.removed.map((e) => (
                    <li key={e.id}>
                      {e.card.name} ({e.card.set.toUpperCase()}) {e.card.collectorNumber}
                      {e.note && <span className="text-warning"> · note: {e.note}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        <div className="modal-action mt-0 flex-wrap">
          <button type="button" className="btn btn-ghost" onClick={cancel}>
            Cancel
          </button>
          {phase === 'review' ? (
            <>
              <button type="button" className="btn btn-outline" onClick={backToEdit}>
                Back to edit
              </button>
              <button type="button" className="btn btn-primary" disabled={!summary.changed} onClick={save}>
                Save
              </button>
            </>
          ) : (
            <button type="button" className="btn btn-primary" disabled={phase === 'working'} onClick={review}>
              Review changes
            </button>
          )}
        </div>
      </div>
      <button type="button" className="modal-backdrop" onClick={cancel} aria-label="Close" />
    </dialog>
  )
}
