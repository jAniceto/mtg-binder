import { useRef, useState } from 'react'
import { fuzzyName, lookupCards } from '../api/scryfall.js'
import { useCollections } from '../state/useCollections.js'
import { toCardSnapshot } from '../utils/cardSnapshot.js'
import { parseCardList } from '../utils/parseCardList.js'

const MAX_LINES = 500
const MAX_FUZZY = 20 // Typo guesses cost one slow request each.

const plural = (n, word, suffix = 's') => `${n} ${word}${n === 1 ? '' : suffix}`

// Modal to paste a list of card names and add them all to the active collection.
export default function BulkAddDialog({ onClose, onDone }) {
  const { dispatch, activeCollection } = useCollections()
  const [text, setText] = useState('')
  const [phase, setPhase] = useState('edit') // 'edit' | 'working' | 'review'
  const [progress, setProgress] = useState('')
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState(null)
  const [result, setResult] = useState(null) // { found, guesses, missing, skipped }
  const [acceptGuess, setAcceptGuess] = useState({}) // index -> boolean
  const controllerRef = useRef(null)

  const parsed = parseCardList(text)

  async function findCards() {
    setError(null)
    setNotice(null)
    if (parsed.items.length > MAX_LINES) {
      setError(`That's ${parsed.items.length} lines. Add up to ${MAX_LINES} at a time.`)
      return
    }
    const controller = new AbortController()
    controllerRef.current = controller
    setPhase('working')
    try {
      setProgress('Looking up cards…')
      const { found, missing } = await lookupCards(parsed.items, {
        signal: controller.signal,
        onProgress: (done, total) => setProgress(`Looking up cards… ${done} of ${total}`),
      })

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

      setResult({ found, guesses, missing: stillMissing, skipped: parsed.skipped })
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

  const accepted = result ? [...result.found, ...result.guesses.filter((_, i) => acceptGuess[i])] : []
  // Keep the order of the pasted list.
  const order = new Map(parsed.items.map((item, i) => [item, i]))
  accepted.sort((a, b) => order.get(a.item) - order.get(b.item))
  const copies = accepted.reduce((n, { item }) => n + item.count, 0)

  function addCards() {
    const items = accepted.flatMap(({ item, card }) =>
      Array.from({ length: item.count }, () => ({ scryfallId: card.id, card: toCardSnapshot(card) })),
    )
    if (items.length > 0) dispatch({ type: 'entry/addMany', collectionId: activeCollection.id, items })
    return `Added ${plural(items.length, 'card')} to ${activeCollection.name}.`
  }

  // Adds what was found, then puts the missing lines back in the box to fix.
  function addAndEditMissing() {
    setNotice(addCards())
    setText(result.missing.map((m) => m.line).join('\n'))
    setResult(null)
    setPhase('edit')
  }

  return (
    <dialog
      className="modal modal-open"
      aria-labelledby="bulk-title"
      open
      onKeyDown={(e) => e.key === 'Escape' && cancel()}
    >
      <div className="modal-box flex max-h-[90vh] w-11/12 max-w-2xl flex-col gap-4">
        <div>
          <h3 id="bulk-title" className="text-lg font-bold">
            Add a list of cards
          </h3>
          <p className="text-sm text-base-content/60">
            To <strong>{activeCollection.name}</strong>. One card per line, like <code>Sol Ring</code>,{' '}
            <code>4 Lightning Bolt</code> or <code>1 Sol Ring (CMM) 410</code>. Names alone get the newest English
            printing.
          </p>
        </div>

        {phase !== 'review' && (
          <>
            <textarea
              className="textarea h-64 w-full font-mono text-sm"
              aria-label="Card list"
              placeholder={'4 Lightning Bolt\n1 Sol Ring (CMM) 410\nCounterspell'}
              value={text}
              disabled={phase === 'working'}
              autoFocus
              onChange={(e) => setText(e.target.value)}
            />
            <p className="text-xs text-base-content/60">
              {plural(parsed.items.length, 'line')} to look up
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

        {notice && (
          <div role="status" className="alert alert-success alert-soft text-sm">
            {notice} Fix the lines below and find them again.
          </div>
        )}

        {error && (
          <div role="alert" className="alert alert-error alert-soft text-sm">
            {error}
          </div>
        )}

        {phase === 'review' && result && (
          <div className="flex flex-col gap-3 overflow-y-auto text-sm">
            <div role="status" className="alert alert-success alert-soft">
              Found {plural(result.found.length, 'card')}
              {result.guesses.length > 0 && ` and ${plural(result.guesses.length, 'close match', 'es')}`}.
            </div>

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
                <p className="mb-1 font-medium">Not found ({result.missing.length})</p>
                <ul className="list-inside list-disc text-base-content/70">
                  {result.missing.map((m, i) => (
                    <li key={m.line + i}>{m.line}</li>
                  ))}
                </ul>
              </div>
            )}

            {result.skipped.length > 0 && (
              <div>
                <p className="mb-1 font-medium">Lines not understood ({result.skipped.length})</p>
                <ul className="list-inside list-disc text-base-content/70">
                  {result.skipped.map((line, i) => (
                    <li key={line + i}>{line}</li>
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
              {result.missing.length > 0 && (
                <button type="button" className="btn btn-outline" onClick={addAndEditMissing}>
                  {copies > 0 ? `Add ${plural(copies, 'card')}, then fix missing` : 'Fix missing lines'}
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary"
                disabled={copies === 0}
                onClick={() => onDone(addCards())}
              >
                Add {plural(copies, 'card')}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              disabled={parsed.items.length === 0 || phase === 'working'}
              onClick={findCards}
            >
              Find cards
            </button>
          )}
        </div>
      </div>
      <button type="button" className="modal-backdrop" onClick={cancel} aria-label="Close" />
    </dialog>
  )
}
