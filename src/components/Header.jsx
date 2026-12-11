export default function Header() {
  return (
    <header className="container-fluid">
      <nav>
        <ul>
          <li>
            <strong>MtG Binder</strong>
          </li>
        </ul>
        <ul>
          {/* Collection picker and import/export come in later steps. */}
          <li>
            <small className="muted">No collection yet</small>
          </li>
        </ul>
      </nav>
    </header>
  )
}
