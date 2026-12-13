import { useEffect, useId, useState } from 'react'
import { autocomplete, fetchSearchPage, searchCards } from '../api/scryfall.js'
import { useDebouncedValue } from '../hooks/useDebouncedValue.js'
import PrintingPicker from './PrintingPicker.jsx'
import SearchResult from './SearchResult.jsx'

const MIN_QUERY_LENGTH = 2
const initialResults = { status: 'idle', cards: [], totalCards: 0, nextPage: null, error: null }

export default function SearchPanel() {
  const listId = useId()
  const [query, setQuery] = useState('')
  const [suggestions, setSuggestions] = useState([])
  const [results, setResults] = useState(initialResults)
  const [loadingMore, setLoadingMore] = useState(false)
  const [chosenCard, setChosenCard] = useState(null)

  const searchTerm = useDebouncedValue(query.trim(), 400)
  const suggestTerm = useDebouncedValue(query.trim(), 200)

  // Name suggestions while typing.
  useEffect(() => {
    if (suggestTerm.length < MIN_QUERY_LENGTH) {
      setSuggestions([])
      return
    }
    const controller = new AbortController()
    autocomplete(suggestTerm, { signal: controller.signal })
      .then(setSuggestions)
      .catch(() => setSuggestions([])) // Suggestions are optional; ignore failures.
    return () => controller.abort()
  }, [suggestTerm])

  // Search once typing pauses.
  useEffect(() => {
    if (searchTerm.length < MIN_QUERY_LENGTH) {
      setResults(initialResults)
      return
    }
    const controller = new AbortController()
    setResults((prev) => ({ ...prev, status: 'loading', error: null }))
    searchCards(searchTerm, { signal: controller.signal })
      .then((page) => setResults({ status: 'done', ...page, error: null }))
      .catch((err) => {
        if (err.name === 'AbortError') return
        setResults({ ...initialResults, status: 'error', error: err.message })
      })
    return () => controller.abort()
  }, [searchTerm])

  async function loadMore() {
    if (!results.nextPage || loadingMore) return
    setLoadingMore(true)
    try {
      const page = await fetchSearchPage(results.nextPage)
      setResults((prev) => ({ ...prev, cards: [...prev.cards, ...page.cards], nextPage: page.nextPage }))
    } catch (err) {
      setResults((prev) => ({ ...prev, error: err.message }))
    } finally {
      setLoadingMore(false)
    }
  }

  return (
    <section className="card bg-base-100 shadow-sm" aria-labelledby="search-heading">
      <div className="card-body gap-4">
        <h2 id="search-heading" className="card-title">
          Add cards to collection
        </h2>

        <form role="search" onSubmit={(e) => e.preventDefault()}>
          <label className="input w-full">
            <svg className="h-4 w-4 opacity-50" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              type="search"
              name="q"
              className="grow"
              placeholder="Search cards, e.g. Sol Ring"
              aria-label="Search cards"
              autoComplete="off"
              list={listId}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {results.status === 'loading' && <span className="loading loading-spinner loading-sm" aria-label="Searching" />}
          </label>
          <datalist id={listId}>
            {suggestions.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </form>

        <SearchStatus results={results} />

        {results.cards.length > 0 && (
          <ul className="flex max-h-[70vh] flex-col gap-2 overflow-y-auto pr-1">
            {results.cards.map((card) => (
              <SearchResult key={card.id} card={card} onChoose={setChosenCard} />
            ))}
          </ul>
        )}

        {results.nextPage && (
          <button type="button" className="btn btn-outline btn-sm" onClick={loadMore} disabled={loadingMore}>
            {loadingMore ? <span className="loading loading-spinner loading-xs" /> : 'Load more'}
          </button>
        )}
      </div>

      {chosenCard && <PrintingPicker card={chosenCard} onClose={() => setChosenCard(null)} />}
    </section>
  )
}

function SearchStatus({ results }) {
  if (results.error) {
    return (
      <div role="alert" className="alert alert-error alert-soft text-sm">
        {results.error}
      </div>
    )
  }
  if (results.status === 'idle') {
    return (
      <p className="text-sm text-base-content/60">
        Type at least {MIN_QUERY_LENGTH} characters to search. Scryfall search syntax works too.
      </p>
    )
  }
  if (results.status === 'done' && results.cards.length === 0) {
    return <p className="text-sm text-base-content/60">No cards found.</p>
  }
  if (results.status === 'done') {
    return (
      <p className="text-sm text-base-content/60">
        Showing {results.cards.length} of {results.totalCards} cards
      </p>
    )
  }
  return null
}
