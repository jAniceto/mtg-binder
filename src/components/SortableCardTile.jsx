import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import CardTile from './CardTile.jsx'

// Mouse and touch drags start anywhere on the card (after a small move, so
// clicks still open details). Keyboard drags start from the corner handle,
// so Enter on the card still opens details.
export default function SortableCardTile({ entry, onOpen, onRemove }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: entry.id })

  const style = { transform: CSS.Transform.toString(transform), transition }

  return (
    <li
      ref={setNodeRef}
      style={style}
      className="touch-manipulation"
      onMouseDown={listeners?.onMouseDown}
      onTouchStart={listeners?.onTouchStart}
    >
      <CardTile
        entry={entry}
        onOpen={onOpen}
        onRemove={onRemove}
        isDragging={isDragging}
        handle={{ ref: setActivatorNodeRef, attributes, onKeyDown: listeners?.onKeyDown }}
      />
    </li>
  )
}
