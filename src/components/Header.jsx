import { useEffect, useRef, useState } from 'react'
import { buildExport, downloadJson, exportFileName } from '../state/importExport.js'
import { useCollections } from '../state/useCollections.js'
import ConfirmDialog from './ConfirmDialog.jsx'
import ImportDialog from './ImportDialog.jsx'
import NameDialog from './NameDialog.jsx'
import OfflineDialog from './OfflineDialog.jsx'
import ShareDialog from './ShareDialog.jsx'

export default function Header() {
  const { state, dispatch, activeCollection } = useCollections()
  const [dialog, setDialog] = useState(null) // 'create' | 'rename' | 'delete' | 'import' | 'offline' | 'share' | null
  const [message, setMessage] = useState(null)
  const menuRef = useRef(null)
  const close = () => setDialog(null)

  // Hide the import message after a few seconds.
  useEffect(() => {
    if (!message) return
    const id = setTimeout(() => setMessage(null), 4000)
    return () => clearTimeout(id)
  }, [message])

  function closeMenu() {
    menuRef.current?.removeAttribute('open')
  }

  function exportAll() {
    downloadJson(buildExport(state), exportFileName())
    closeMenu()
  }

  function exportCurrent() {
    downloadJson(buildExport(state, activeCollection.id), exportFileName(activeCollection.name))
    closeMenu()
  }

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
        <details className="dropdown dropdown-end" ref={menuRef}>
          <summary className="btn btn-sm btn-outline">Import / Export</summary>
          <ul className="menu dropdown-content z-10 mt-1 w-60 rounded-box bg-base-100 p-2 shadow-lg">
            <li>
              <button type="button" onClick={exportAll}>
                Export all collections
              </button>
            </li>
            <li>
              <button type="button" onClick={exportCurrent}>
                Export “{activeCollection.name}”
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => {
                  closeMenu()
                  setDialog('import')
                }}
              >
                Import from file…
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => {
                  closeMenu()
                  setDialog('share')
                }}
              >
                Share “{activeCollection.name}” as link…
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => {
                  closeMenu()
                  setDialog('offline')
                }}
              >
                Offline images…
              </button>
            </li>
          </ul>
        </details>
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
          message={`"${activeCollection.name}" and its ${activeCollection.entries.length} cards will be removed. You can export first if you want a backup.`}
          confirmLabel="Delete"
          onClose={close}
          onConfirm={() => {
            dispatch({ type: 'collection/delete', collectionId: activeCollection.id })
            close()
          }}
        />
      )}
      {dialog === 'import' && (
        <ImportDialog
          onClose={close}
          onDone={(text) => {
            close()
            setMessage(text)
          }}
        />
      )}

      {dialog === 'offline' && <OfflineDialog onClose={close} />}
      {dialog === 'share' && <ShareDialog collection={activeCollection} onClose={close} />}

      {message && (
        <div className="toast toast-end z-[1000]">
          <div role="status" className="alert alert-success">
            {message}
          </div>
        </div>
      )}
    </header>
  )
}
