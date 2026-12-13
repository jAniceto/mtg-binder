import { useEffect, useMemo, useRef, useState } from 'react'
import { getAllSetCards, getSets, isMainSetCard, onePrintingPerCard } from '../api/scryfall.js'
import { useCollections } from '../state/useCollections.js'
import { toCardSnapshot } from '../utils/cardSnapshot.js'

const MAX_MATCHES = 8
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

function matches(set, text) {
  return set.name.toLowerCase().includes(text) || set.code.toLowerCase() === text
}

// Panel to find a set and add all of its cards to the active collection.
export default function SetPanel() {
  const { dispatch, activeCollection } = useCollections()
  const [sets, setSets] = useState({ status: 'idle', list: [], error: null })
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(null)
  const [mainOnly, setMainOnly] = useState(true)
  const [onePerCard, setOnePerCard] = useState(false)
  const [skipOwned, setSkipOwned] = useState(false)
  // Cards of the selected set, loaded as soon as it is picked so the
  // options can show exact counts. { status, cards, loaded, total, error }
  const [setCards, setSetCards] = useState(null)
  const [message, setMessage] = useState(null) // { kind: 'success' | 'error', text }
  const controllerRef = useRef(null)

  // Load the set list the first time the search box is used.
  function loadSets() {
    if (sets.status !== 'idle') return
    setSets({ status: 'loading', list: [], error: null })
    getSets()
      .then((list) => setSets({ status: 'done', list, error: null }))
      .catch((err) => setSets({ status: 'error', list: [], error: err.message }))
  }

  // Stop a running download if the panel goes away.
  useEffect(() => () => controllerRef.current?.abort(), [])

  const loading = setCards?.status === 'loading'
  const text = query.trim().toLowerCase()
  const found = text ? sets.list.filter((s) => matches(s, text)).slice(0, MAX_MATCHES) : []
  const hasExtras = selected?.printed_size && selected.printed_size < selected.card_count

  // What each option would add, given the current choices.
  const counts = useMemo(() => {
    if (setCards?.status !== 'done') return null
    const owned = new Set(activeCollection.entries.map((e) => e.card.name.toLowerCase()))
    const notOwned = (cards) => (skipOwned ? cards.filter((c) => !owned.has(c.name.toLowerCase())) : cards)
    const base = mainOnly && hasExtras ? setCards.cards.filter((c) => isMainSetCard(c, selected)) : setCards.cards
    const every = notOwned(base)
    const one = notOwned(onePrintingPerCard(base))
    return {
      every,
      one,
      skipped: (onePerCard ? onePrintingPerCard(base) : base).length - (onePerCard ? one : every).length,
    }
  }, [setCards, mainOnly, hasExtras, selected, skipOwned, onePerCard, activeCollection.entries])

  const toAdd = counts ? (onePerCard ? counts.one : counts.every) : []

  function loadSetCards(set) {
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    setSetCards({ status: 'loading', cards: [], loaded: 0, total: set.card_count, error: null })
    getAllSetCards(set.code, {
      signal: controller.signal,
      onProgress: (loaded, total) => setSetCards((prev) => ({ ...prev, loaded, total })),
    })
      .then((cards) => setSetCards({ status: 'done', cards, loaded: cards.length, total: cards.length, error: null }))
      .catch((err) => {
        if (err.name === 'AbortError') return
        setSetCards({ status: 'error', cards: [], loaded: 0, total: 0, error: err.message })
      })
  }

  function choose(set) {
    setSelected(set)
    setQuery('')
    setMessage(null)
    setMainOnly(true)
    setOnePerCard(false)
    setSkipOwned(false)
    loadSetCards(set)
  }

  function clearSelected() {
    controllerRef.current?.abort()
    setSelected(null)
    setSetCards(null)
  }

  function addAll() {
    const skippedText =
      counts.skipped > 0 ? ` Skipped ${plural(counts.skipped, 'card')} already in the collection.` : ''
    if (toAdd.length === 0) {
      setMessage({
        kind: counts.skipped > 0 ? 'success' : 'error',
        text: counts.skipped > 0 ? `Nothing to add.${skippedText}` : `No English cards found in ${selected.name}.`,
      })
      return
    }
    dispatch({
      type: 'entry/addMany',
      collectionId: activeCollection.id,
      items: toAdd.map((c) => ({ scryfallId: c.id, card: toCardSnapshot(c) })),
    })
    setMessage({
      kind: 'success',
      text: `Added ${plural(toAdd.length, 'card')} from ${selected.name} to ${activeCollection.name}.${skippedText}`,
    })
  }

  return (
    <section className="card bg-base-100 shadow-sm" aria-labelledby="set-heading">
      <div className="card-body gap-4">
        <h2 id="set-heading" className="card-title">
          Add a set to collection
        </h2>

        <label className="input w-full">
          <svg
            className="h-4 w-4 opacity-50"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            type="search"
            className="grow"
            placeholder="Set name or code, e.g. Dominaria or DMU"
            aria-label="Search sets"
            autoComplete="off"
            value={query}
            onFocus={loadSets}
            onChange={(e) => {
              loadSets()
              setQuery(e.target.value)
            }}
          />
          {sets.status === 'loading' && (
            <span className="loading loading-spinner loading-sm" aria-label="Loading sets" />
          )}
        </label>

        {sets.error && (
          <div role="alert" className="alert alert-error alert-soft text-sm">
            {sets.error}
          </div>
        )}

        {text &&
          sets.status === 'done' &&
          (found.length === 0 ? (
            <p className="text-sm text-base-content/60">No sets match “{query.trim()}”.</p>
          ) : (
            <ul className="menu w-full rounded-box bg-base-200 p-1" aria-label="Matching sets">
              {found.map((s) => (
                <li key={s.code}>
                  <button type="button" onClick={() => choose(s)} className="flex items-center gap-2">
                    <SetIcon set={s} />
                    <span className="min-w-0 flex-1 truncate">{s.name}</span>
                    <span className="text-xs text-base-content/60">
                      {s.code.toUpperCase()} · {s.released_at?.slice(0, 4)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ))}

        {selected && (
          <div className="flex flex-col gap-3 rounded-box border border-base-300 p-3">
            <div className="flex items-center gap-3">
              <SetIcon set={selected} size="h-8 w-8" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{selected.name}</p>
                <p className="text-xs text-base-content/60">
                  {selected.code.toUpperCase()} · {selected.released_at} · {plural(selected.card_count, 'card')}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-xs btn-circle"
                aria-label="Clear selected set"
                onClick={clearSelected}
              >
                ✕
              </button>
            </div>

            {hasExtras && (
              <label className="flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  className="checkbox checkbox-sm mt-0.5"
                  checked={mainOnly}
                  onChange={(e) => setMainOnly(e.target.checked)}
                />
                <span>
                  Main set only (#1–{selected.printed_size})
                  <span className="block text-xs text-base-content/60">
                    Leaves out {selected.card_count - selected.printed_size} extras like borderless and showcase cards.
                  </span>
                </span>
              </label>
            )}

            <fieldset className="flex flex-col gap-1 text-sm">
              <legend className="sr-only">Which printings</legend>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  className="radio radio-sm"
                  name="printings"
                  checked={!onePerCard}
                  onChange={() => setOnePerCard(false)}
                />
                <span className="flex-1">Every printing in the set</span>
                <Count value={counts?.every.length} loading={loading} />
              </label>
              <label className="flex items-start gap-2">
                <input
                  type="radio"
                  className="radio radio-sm mt-0.5"
                  name="printings"
                  checked={onePerCard}
                  onChange={() => setOnePerCard(true)}
                />
                <span className="flex-1">
                  One printing of each card
                  <span className="block text-xs text-base-content/60">
                    Keeps the lowest-numbered version, so a card with alternate art is added once.
                  </span>
                </span>
                <Count value={counts?.one.length} loading={loading} />
              </label>
            </fieldset>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="checkbox checkbox-sm"
                checked={skipOwned}
                onChange={(e) => setSkipOwned(e.target.checked)}
              />
              Skip cards already in {activeCollection.name}
            </label>

            {loading && (
              <div className="flex flex-col gap-1" role="status">
                <progress
                  className="progress progress-primary w-full"
                  value={setCards.loaded}
                  max={setCards.total || 1}
                />
                <span className="text-xs text-base-content/60">
                  Counting cards… {setCards.loaded} of {setCards.total}
                </span>
              </div>
            )}

            {setCards?.status === 'error' && (
              <div role="alert" className="alert alert-error alert-soft text-sm">
                <span>{setCards.error}</span>
                <button type="button" className="btn btn-sm" onClick={() => loadSetCards(selected)}>
                  Try again
                </button>
              </div>
            )}

            <button type="button" className="btn btn-primary btn-sm" disabled={!counts} onClick={addAll}>
              {counts ? `Add ${plural(toAdd.length, 'card')} to ${activeCollection.name}` : 'Add cards'}
            </button>
          </div>
        )}

        {message && (
          <div
            role={message.kind === 'error' ? 'alert' : 'status'}
            className={`alert alert-soft text-sm ${message.kind === 'error' ? 'alert-error' : 'alert-success'}`}
          >
            {message.text}
          </div>
        )}
      </div>
    </section>
  )
}

function Count({ value, loading }) {
  if (loading) return <span className="loading loading-dots loading-xs opacity-60" aria-label="Counting" />
  if (value == null) return null
  return <span className="badge badge-sm badge-ghost tabular-nums">{value}</span>
}

function SetIcon({ set, size = 'h-5 w-5' }) {
  if (!set.icon_svg_uri) return <span className={size} />
  return <img src={set.icon_svg_uri} alt="" className={`${size} shrink-0 dark:invert`} loading="lazy" />
}
