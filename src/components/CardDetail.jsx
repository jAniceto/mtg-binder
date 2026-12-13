import { useState } from 'react'
import { useCollections } from '../state/useCollections.js'
import { useEscapeKey } from '../hooks/useEscapeKey.js'
import PrintingPicker from './PrintingPicker.jsx'
import CardPrice from './CardPrice.jsx'

// Modal with a large image, printing info and an editable note.
// onChangePrinting(entry, printing) swaps the entry to another printing.
export default function CardDetail({ entryId, onClose, onRemove, onChangePrinting }) {
  const [picking, setPicking] = useState(false)
  // While the printing picker is open, Escape closes only the picker.
  useEscapeKey(() => {
    if (!picking) onClose()
  })
  const { dispatch, activeCollection } = useCollections()
  const entry = activeCollection.entries.find((e) => e.id === entryId)
  if (!entry) return null
  const { card } = entry

  function setNote(note) {
    dispatch({ type: 'entry/update', collectionId: activeCollection.id, entryId, note })
  }

  return (
    <>
      <dialog className="modal modal-open" aria-labelledby="detail-title" open>
        <div className="modal-box w-11/12 max-w-3xl">
          <button
            type="button"
            className="btn btn-sm btn-circle btn-ghost absolute right-3 top-3"
            onClick={onClose}
            aria-label="Close"
          >
            ✕
          </button>

          <div className="grid gap-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            {card.imageNormal ? (
              <img src={card.imageNormal} alt={card.name} className="aspect-[488/680] w-full rounded-xl shadow" />
            ) : (
              <div className="flex aspect-[488/680] w-full items-center justify-center rounded-xl bg-base-300">
                No image
              </div>
            )}

            <div className="flex flex-col gap-4">
              <div>
                <h3 id="detail-title" className="text-xl font-bold">
                  {card.name}
                </h3>
                <p className="text-base-content/70">{card.setName}</p>
              </div>

              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                <dt className="text-base-content/60">Set</dt>
                <dd>{card.set.toUpperCase()}</dd>
                <dt className="text-base-content/60">Number</dt>
                <dd>#{card.collectorNumber}</dd>
                {card.rarity && (
                  <>
                    <dt className="text-base-content/60">Rarity</dt>
                    <dd className="capitalize">{card.rarity}</dd>
                  </>
                )}
                {card.releasedAt && (
                  <>
                    <dt className="text-base-content/60">Released</dt>
                    <dd>{card.releasedAt}</dd>
                  </>
                )}
                <CardPrice scryfallId={entry.scryfallId} />
              </dl>
              <p className="-mt-2 text-xs text-base-content/50">Prices from Scryfall, updated once a day.</p>

              <label className="flex flex-col gap-1">
                <span className="text-sm font-medium">Note</span>
                <textarea
                  className="textarea w-full"
                  rows={4}
                  maxLength={500}
                  placeholder="Condition, where it came from, trade plans…"
                  value={entry.note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </label>

              <div className="mt-auto flex flex-wrap gap-2">
                <button type="button" className="btn btn-sm btn-primary btn-outline" onClick={() => setPicking(true)}>
                  Change printing
                </button>
                {card.scryfallUri && (
                  <a className="btn btn-sm btn-outline" href={card.scryfallUri} target="_blank" rel="noreferrer">
                    View on Scryfall
                  </a>
                )}
                <button type="button" className="btn btn-sm btn-error btn-outline" onClick={onRemove}>
                  Remove from collection
                </button>
              </div>
            </div>
          </div>
        </div>
        <button type="button" className="modal-backdrop" onClick={onClose} aria-label="Close" />
      </dialog>

      {picking && (
        <PrintingPicker
          card={card}
          currentId={entry.scryfallId}
          onClose={() => setPicking(false)}
          onChoose={(printing) => {
            setPicking(false)
            onChangePrinting(entry, printing)
          }}
        />
      )}
    </>
  )
}
