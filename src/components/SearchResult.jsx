import { getImage } from '../utils/cardImage.js'

export default function SearchResult({ card }) {
  const image = getImage(card, 'small')

  return (
    <li className="flex items-center gap-3 rounded-box p-2 hover:bg-base-200">
      {image ? (
        <img
          src={image}
          alt={card.name}
          loading="lazy"
          width="73"
          height="102"
          className="h-[102px] w-[73px] shrink-0 rounded-md"
        />
      ) : (
        <div className="flex h-[102px] w-[73px] shrink-0 items-center justify-center rounded-md bg-base-300 text-xs">
          No image
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{card.name}</p>
        <p className="truncate text-sm text-base-content/70">{card.type_line}</p>
        <p className="truncate text-xs text-base-content/50">
          {card.set_name} ({card.set.toUpperCase()}) #{card.collector_number}
        </p>
      </div>
      {/* Picking a printing and adding it to a collection comes in step 3. */}
      <button type="button" className="btn btn-sm btn-primary" disabled title="Coming in step 3">
        Choose printing
      </button>
    </li>
  )
}
