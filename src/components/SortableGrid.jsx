import { useState } from 'react'
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { SortableContext, rectSortingStrategy, sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import CardTile from './CardTile.jsx'
import SortableCardTile from './SortableCardTile.jsx'

// As many columns as fit, each exactly --card-size wide (set by the card size
// slider), but never wider than the grid on small screens.
export const GRID_CLASSES = 'grid grid-cols-[repeat(auto-fill,min(var(--card-size,150px),100%))] gap-4'

// Card grid that can be reordered by drag and drop.
// Calls onMove(fromIndex, toIndex) when a card is dropped in a new place.
export default function SortableGrid({ entries, onMove, onOpen, onRemove }) {
  const [activeId, setActiveId] = useState(null)
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const activeEntry = activeId ? entries.find((e) => e.id === activeId) : null

  function handleDragEnd({ active, over }) {
    setActiveId(null)
    if (!over || active.id === over.id) return
    const from = entries.findIndex((e) => e.id === active.id)
    const to = entries.findIndex((e) => e.id === over.id)
    if (from !== -1 && to !== -1) onMove(from, to)
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={({ active }) => setActiveId(active.id)}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveId(null)}
      accessibility={{
        announcements: {
          onDragStart: ({ active }) => `Picked up ${nameOf(entries, active.id)}.`,
          onDragOver: ({ active, over }) =>
            over ? `${nameOf(entries, active.id)} is at position ${positionOf(entries, over.id)}.` : undefined,
          onDragEnd: ({ active, over }) =>
            over
              ? `${nameOf(entries, active.id)} dropped at position ${positionOf(entries, over.id)}.`
              : `${nameOf(entries, active.id)} dropped.`,
          onDragCancel: ({ active }) => `Moving ${nameOf(entries, active.id)} was cancelled.`,
        },
      }}
    >
      <SortableContext items={entries.map((e) => e.id)} strategy={rectSortingStrategy}>
        <ul className={GRID_CLASSES}>
          {entries.map((entry) => (
            <SortableCardTile
              key={entry.id}
              entry={entry}
              onOpen={() => onOpen(entry)}
              onRemove={() => onRemove(entry)}
            />
          ))}
        </ul>
      </SortableContext>
      <DragOverlay>{activeEntry ? <CardTile entry={activeEntry} overlay /> : null}</DragOverlay>
    </DndContext>
  )
}

function nameOf(entries, id) {
  return entries.find((e) => e.id === id)?.card.name ?? 'Card'
}

function positionOf(entries, id) {
  return entries.findIndex((e) => e.id === id) + 1
}
