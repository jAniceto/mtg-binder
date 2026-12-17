import { DEFAULT_COLUMNS, TABLE_COLUMNS } from '../utils/tableColumns.js'

// Dropdown of checkboxes that picks the table view's columns, kept in table
// order. At least one column stays on.
export default function ColumnPicker({ columnIds, onChange }) {
  function toggle(id, on) {
    const next = on ? [...columnIds, id] : columnIds.filter((c) => c !== id)
    if (next.length) onChange(TABLE_COLUMNS.map((c) => c.id).filter((c) => next.includes(c)))
  }

  return (
    <div className="dropdown">
      <div tabIndex={0} role="button" className="btn btn-sm btn-outline" aria-label="Choose columns">
        <svg
          className="h-4 w-4"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M9 4v16M15 4v16" />
        </svg>
        Columns ({columnIds.length})
      </div>
      <div
        tabIndex={0}
        className="dropdown-content z-30 mt-1 w-60 rounded-box border border-base-300 bg-base-100 p-2 shadow-lg"
        data-testid="column-picker"
      >
        <ul className="flex flex-col">
          {TABLE_COLUMNS.map((column) => {
            const checked = columnIds.includes(column.id)
            return (
              <li key={column.id}>
                <label className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm hover:bg-base-200">
                  <input
                    type="checkbox"
                    className="checkbox checkbox-xs"
                    checked={checked}
                    disabled={checked && columnIds.length === 1}
                    onChange={(e) => toggle(column.id, e.target.checked)}
                  />
                  {column.label}
                </label>
              </li>
            )
          })}
        </ul>
        <div className="mt-1 border-t border-base-300 pt-2">
          <button type="button" className="btn btn-ghost btn-xs w-full" onClick={() => onChange([...DEFAULT_COLUMNS])}>
            Reset to default
          </button>
        </div>
      </div>
    </div>
  )
}
