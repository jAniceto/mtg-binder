import Header from './components/Header.jsx'
import SearchPanel from './components/SearchPanel.jsx'
import CollectionView from './components/CollectionView.jsx'

export default function App() {
  return (
    <>
      <Header />
      <main className="container-fluid app-layout">
        <SearchPanel />
        <CollectionView />
      </main>
    </>
  )
}
