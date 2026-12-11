// One card in the collection grid. Click the card to open its details;
// the buttons in the corner show on hover or keyboard focus.
// `handle` is the drag handle props from SortableCardTile (keyboard dragging).
// `overlay` draws the floating copy shown while dragging.
export default function CardTile({ entry, onOpen, onRemove, handle, isDragging = false, overlay = false }) {
  const { card } = entry

  const image = card.imageNormal ? (
    <img
      src={card.imageNormal}
      alt=""
      loading="lazy"
      draggable={false}
      className="aspect-[488/680] w-full rounded-lg shadow-sm transition group-hover:shadow-md"
    />
  ) : (
    <div className="flex aspect-[488/680] w-full items-center justify-center rounded-lg bg-base-300 p-2 text-center text-sm">
      {card.name}
    </div>
  )

  if (overlay) {
    return <div className="rotate-2 cursor-grabbing rounded-lg shadow-2xl ring-2 ring-primary">{image}</div>
  }

  return (
    <div className={`group relative flex flex-col gap-1 ${isDragging ? 'opacity-30' : ''}`}>
      <button
        type="button"
        className="rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        onClick={onOpen}
        aria-label={`${card.name}, ${card.setName}. Show details`}
      >
        {image}
      </button>

      <div className="absolute right-1.5 top-1.5 flex gap-1 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
        {handle && (
          <button
            type="button"
            ref={handle.ref}
            {...handle.attributes}
            onKeyDown={handle.onKeyDown}
            className="btn btn-circle btn-xs cursor-grab border-none bg-base-100/90 shadow"
            aria-label={`Move ${card.name}`}
            title="Drag to move (or focus and press Space, then arrow keys)"
          >
            ⠿
          </button>
        )}
        <button
          type="button"
          className="btn btn-circle btn-xs border-none bg-base-100/90 shadow hover:bg-error hover:text-error-content"
          onClick={onRemove}
          aria-label={`Remove ${card.name}`}
          title="Remove"
        >
          ✕
        </button>
      </div>

      <div className="flex items-center gap-1 text-xs text-base-content/60">
        <span className="truncate">
          {card.set.toUpperCase()} #{card.collectorNumber}
        </span>
        {entry.note && (
          <span className="badge badge-ghost badge-xs shrink-0" title={entry.note}>
            note
          </span>
        )}
      </div>
    </div>
  )
}
