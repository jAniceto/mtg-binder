import { useEscapeKey } from '../hooks/useEscapeKey.js'
import { useState } from 'react'
import { findConflicts, parseImport } from '../state/importExport.js'
import { useCollections } from '../state/useCollections.js'

// Modal to import collections from an exported .json file.
export default function ImportDialog({ onClose, onDone }) {
  useEscapeKey(onClose)
  const { state, dispatch } = useCollections()
  const [file, setFile] = useState(null) // { name, collections, cardCount }
  const [error, setError] = useState(null)
  const [mode, setMode] = useState('merge')
  const [onConflict, setOnConflict] = useState('keep-both')

  const conflicts = file ? findConflicts(state, file.collections) : []

  async function handleFile(e) {
    const picked = e.target.files?.[0]
    setFile(null)
    setError(null)
    if (!picked) return
    try {
      const parsed = parseImport(await picked.text())
      setFile({ name: picked.name, ...parsed })
    } catch (err) {
      setError(err.name === 'ImportError' ? err.message : 'This file could not be read.')
    }
  }

  function handleImport() {
    dispatch({ type: 'state/import', collections: file.collections, mode, onConflict })
    const n = file.collections.length
    onDone(`Imported ${n} ${n === 1 ? 'collection' : 'collections'} with ${file.cardCount} cards.`)
  }

  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

  return (
    <dialog className="modal modal-open" aria-labelledby="import-title" open>
      <div className="modal-box flex flex-col gap-4">
        <h3 id="import-title" className="text-lg font-bold">
          Import collections
        </h3>

        <input
          type="file"
          accept=".json,application/json"
          className="file-input w-full"
          aria-label="Export file"
          onChange={handleFile}
        />

        {error && (
          <div role="alert" className="alert alert-error alert-soft text-sm">
            {error}
          </div>
        )}

        {file && (
          <>
            <div className="rounded-box bg-base-200 p-3 text-sm">
              <p className="font-medium">
                {file.name}: {plural(file.collections.length, 'collection')}, {plural(file.cardCount, 'card')}
              </p>
              <ul className="mt-1 list-inside list-disc text-base-content/70">
                {file.collections.map((c) => (
                  <li key={c.id}>
                    {c.name} ({plural(c.entries.length, 'card')})
                  </li>
                ))}
              </ul>
            </div>

            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-sm font-medium">How to import</legend>
              <label className="flex items-start gap-2">
                <input
                  type="radio"
                  className="radio radio-sm mt-0.5"
                  name="mode"
                  checked={mode === 'merge'}
                  onChange={() => setMode('merge')}
                />
                <span>
                  Add to my collections
                  <span className="block text-xs text-base-content/60">Your current collections stay.</span>
                </span>
              </label>
              <label className="flex items-start gap-2">
                <input
                  type="radio"
                  className="radio radio-sm mt-0.5"
                  name="mode"
                  checked={mode === 'replace'}
                  onChange={() => setMode('replace')}
                />
                <span>
                  Replace everything
                  <span className="block text-xs text-base-content/60">
                    Your {plural(state.collections.length, 'current collection')} will be deleted.
                  </span>
                </span>
              </label>
            </fieldset>

            {mode === 'merge' && conflicts.length > 0 && (
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-1 text-sm font-medium">
                  {conflicts.length === 1
                    ? `"${conflicts[0].name}" is already here`
                    : `${conflicts.length} of these collections are already here`}
                </legend>
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    className="radio radio-sm"
                    name="conflict"
                    checked={onConflict === 'keep-both'}
                    onChange={() => setOnConflict('keep-both')}
                  />
                  Keep both (the imported copy gets “(imported)” in its name)
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    className="radio radio-sm"
                    name="conflict"
                    checked={onConflict === 'overwrite'}
                    onChange={() => setOnConflict('overwrite')}
                  />
                  Overwrite with the file's version
                </label>
              </fieldset>
            )}
          </>
        )}

        <div className="modal-action mt-0">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={`btn ${mode === 'replace' ? 'btn-error' : 'btn-primary'}`}
            disabled={!file}
            onClick={handleImport}
          >
            {mode === 'replace' ? 'Replace and import' : 'Import'}
          </button>
        </div>
      </div>
      <button type="button" className="modal-backdrop" onClick={onClose} aria-label="Close" />
    </dialog>
  )
}
