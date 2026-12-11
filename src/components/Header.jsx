import { useState } from 'react'
import { useCollections } from '../state/useCollections.js'
import ConfirmDialog from './ConfirmDialog.jsx'
import NameDialog from './NameDialog.jsx'

export default function Header() {
  const { state, dispatch, activeCollection } = useCollections()
  const [dialog, setDialog] = useState(null) // 'create' | 'rename' | 'delete' | null
  const close = () => setDialog(null)

  return (
    <header className="navbar gap-2 bg-base-100 px-4 shadow-sm">
      <div className="flex-1">
        <span className="text-xl font-bold">MtG Binder</span>
      </div>

      <div className="flex flex-none flex-wrap items-center gap-2">
        <select
          className="select select-sm w-48"
          aria-label="Active collection"
          value={state.activeCollectionId}
          onChange={(e) => dispatch({ type: 'collection/select', collectionId: e.target.value })}
        >
          {state.collections.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.entries.length})
            </option>
          ))}
        </select>
        <button type="button" className="btn btn-sm btn-primary" onClick={() => setDialog('create')}>
          New
        </button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => setDialog('rename')}>
          Rename
        </button>
        <button type="button" className="btn btn-sm btn-ghost text-error" onClick={() => setDialog('delete')}>
          Delete
        </button>
      </div>

      {dialog === 'create' && (
        <NameDialog
          title="New collection"
          submitLabel="Create"
          onClose={close}
          onSubmit={(name) => {
            dispatch({ type: 'collection/create', name })
            close()
          }}
        />
      )}
      {dialog === 'rename' && (
        <NameDialog
          title="Rename collection"
          submitLabel="Rename"
          initialName={activeCollection.name}
          onClose={close}
          onSubmit={(name) => {
            dispatch({ type: 'collection/rename', collectionId: activeCollection.id, name })
            close()
          }}
        />
      )}
      {dialog === 'delete' && (
        <ConfirmDialog
          title="Delete collection?"
          message={`"${activeCollection.name}" and its ${activeCollection.entries.length} cards will be removed from this browser. Export it first if you want a backup.`}
          confirmLabel="Delete"
          onClose={close}
          onConfirm={() => {
            dispatch({ type: 'collection/delete', collectionId: activeCollection.id })
            close()
          }}
        />
      )}
    </header>
  )
}
