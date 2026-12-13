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
    <div className={`group relative ${isDragging ? 'opacity-30' : ''}`}>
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

      {/* Info button when the card has a note: hover or focus shows the note,
          click opens the details where the note can be edited. */}
      {entry.note && (
        <div className="tooltip tooltip-right absolute bottom-1.5 left-1.5">
          <div className="tooltip-content max-w-60 whitespace-pre-line text-left">{entry.note}</div>
          <button
            type="button"
            className="btn btn-circle btn-xs border-none bg-base-100/90 shadow"
            onClick={onOpen}
            aria-label={`Note: ${entry.note}`}
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 16v-4M12 8h.01" />
            </svg>
          </button>
        </div>
      )}
    </div>
  )
}
