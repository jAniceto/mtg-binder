import CollectionView from './components/CollectionView.jsx'
import Header from './components/Header.jsx'
import SearchPanel from './components/SearchPanel.jsx'
import SetPanel from './components/SetPanel.jsx'
import SharedLinkWatcher from './components/SharedLinkDialog.jsx'
import CollectionsProvider from './state/CollectionsProvider.jsx'
import { useCollections } from './state/useCollections.js'

export default function App() {
  return (
    <CollectionsProvider>
      <div className="min-h-screen bg-base-200">
        <Header />
        <StorageNotice />
        <main className="grid w-full grid-cols-1 items-start gap-4 p-3 md:grid-cols-[340px_minmax(0,1fr)] xl:grid-cols-[380px_minmax(0,1fr)]">
          {/* Side by side (md+), the add panels stay in view while the list scrolls; if they're
              taller than the window they scroll on their own. z-20 keeps the printing picker
              (which renders inside this column) above the collection grid. */}
          <div className="flex flex-col gap-6 md:sticky md:top-3 md:z-20 md:max-h-[calc(100vh-1.5rem)] md:overflow-y-auto md:overscroll-contain">
            <SearchPanel />
            <SetPanel />
          </div>
          <CollectionView />
        </main>
        <SharedLinkWatcher />
      </div>
    </CollectionsProvider>
  )
}

function StorageNotice() {
  const { storageNotice, dismissStorageNotice } = useCollections()
  if (!storageNotice) return null
  return (
    <div className="px-3 pt-3">
      <div role="alert" className="alert alert-warning">
        <span>{storageNotice}</span>
        <button type="button" className="btn btn-sm btn-ghost" onClick={dismissStorageNotice}>
          Dismiss
        </button>
      </div>
    </div>
  )
}
