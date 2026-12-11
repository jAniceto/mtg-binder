import Header from './components/Header.jsx'
import SearchPanel from './components/SearchPanel.jsx'
import CollectionView from './components/CollectionView.jsx'

export default function App() {
  return (
    <div className="min-h-screen bg-base-200">
      <Header />
      <main className="mx-auto grid max-w-7xl grid-cols-1 items-start gap-6 p-4 md:grid-cols-[minmax(280px,1fr)_2fr]">
        <SearchPanel />
        <CollectionView />
      </main>
    </div>
  )
}
