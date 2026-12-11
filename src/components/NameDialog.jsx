import { useEscapeKey } from '../hooks/useEscapeKey.js'
import { useState } from 'react'

// Small modal that asks for a collection name. Rendered only while open.
export default function NameDialog({ title, initialName = '', submitLabel, onSubmit, onClose }) {
  useEscapeKey(onClose)
  const [name, setName] = useState(initialName)

  function handleSubmit(e) {
    e.preventDefault()
    if (!name.trim()) return
    onSubmit(name.trim())
  }

  return (
    <dialog className="modal modal-open" aria-labelledby="name-dialog-title" open>
      <form className="modal-box flex flex-col gap-4" onSubmit={handleSubmit}>
        <h3 id="name-dialog-title" className="text-lg font-bold">
          {title}
        </h3>
        <input
          className="input w-full"
          aria-label="Collection name"
          placeholder="Collection name"
          maxLength={80}
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <div className="modal-action mt-0">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={!name.trim()}>
            {submitLabel}
          </button>
        </div>
      </form>
      <button type="button" className="modal-backdrop" onClick={onClose} aria-label="Close" />
    </dialog>
  )
}
