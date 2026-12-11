export default function CollectionView() {
  return (
    <section className="panel" aria-labelledby="collection-heading">
      <h2 id="collection-heading">Collection</h2>
      <article className="empty-state">
        <p>Your collection is empty.</p>
        <p className="muted">Search for a card and add a printing to start.</p>
      </article>
    </section>
  )
}
