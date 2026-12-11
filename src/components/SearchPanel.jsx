export default function SearchPanel() {
  return (
    <section className="panel" aria-labelledby="search-heading">
      <h2 id="search-heading">Search</h2>
      <input
        type="search"
        name="q"
        placeholder="Search cards, e.g. Sol Ring"
        aria-label="Search cards"
        disabled
      />
      <p className="muted">Card search arrives in step 2.</p>
    </section>
  )
}
