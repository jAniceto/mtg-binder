import { useCollections } from '../state/useCollections.js'

export default function CollectionView() {
  const { activeCollection } = useCollections()
  const { entries } = activeCollection

  return (
    <section className="card bg-base-100 shadow-sm" aria-labelledby="collection-heading">
      <div className="card-body">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="collection-heading" className="card-title">
            {activeCollection.name}
          </h2>
          <span className="text-sm text-base-content/60">
            {entries.length} {entries.length === 1 ? 'card' : 'cards'}
          </span>
        </div>

        {entries.length === 0 ? (
          <div className="rounded-box border border-dashed border-base-300 p-10 text-center">
            <p className="font-medium">This collection is empty.</p>
            <p className="text-sm text-base-content/60">Search for a card and choose a printing to add it.</p>
          </div>
        ) : (
          // Remove, notes and drag and drop come in steps 4 and 5.
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {entries.map((entry) => (
              <li key={entry.id} className="flex flex-col gap-1">
                {entry.card.imageNormal ? (
                  <img
                    src={entry.card.imageNormal}
                    alt={entry.card.name}
                    loading="lazy"
                    className="aspect-[488/680] w-full rounded-lg"
                  />
                ) : (
                  <div className="flex aspect-[488/680] w-full items-center justify-center rounded-lg bg-base-300 p-2 text-center text-sm">
                    {entry.card.name}
                  </div>
                )}
                <span className="truncate text-xs text-base-content/60">
                  {entry.card.set.toUpperCase()} #{entry.card.collectorNumber}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
