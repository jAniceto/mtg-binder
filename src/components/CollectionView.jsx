export default function CollectionView() {
  return (
    <section className="card bg-base-100 shadow-sm" aria-labelledby="collection-heading">
      <div className="card-body">
        <h2 id="collection-heading" className="card-title">
          Collection
        </h2>
        <div className="rounded-box border border-dashed border-base-300 p-10 text-center">
          <p className="font-medium">Your collection is empty.</p>
          <p className="text-sm text-base-content/60">
            Search for a card and add a printing to start.
          </p>
        </div>
      </div>
    </section>
  )
}
