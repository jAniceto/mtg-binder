export default function Header() {
  return (
    <header className="navbar bg-base-100 px-4 shadow-sm">
      <div className="flex-1">
        <span className="text-xl font-bold">MtG Binder</span>
      </div>
      <div className="flex-none">
        {/* Collection picker and import/export come in later steps. */}
        <span className="text-sm text-base-content/60">No collection yet</span>
      </div>
    </header>
  )
}
