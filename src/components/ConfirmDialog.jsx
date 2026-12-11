import { useEscapeKey } from '../hooks/useEscapeKey.js'

// Yes/no modal. Rendered only while open.
export default function ConfirmDialog({
  title,
  message,
  confirmLabel,
  confirmClass = 'btn-error',
  onConfirm,
  onClose,
}) {
  useEscapeKey(onClose)
  return (
    <dialog className="modal modal-open" aria-labelledby="confirm-dialog-title" open>
      <div className="modal-box flex flex-col gap-4">
        <h3 id="confirm-dialog-title" className="text-lg font-bold">
          {title}
        </h3>
        <p>{message}</p>
        <div className="modal-action mt-0">
          <button type="button" className="btn btn-ghost" onClick={onClose} autoFocus>
            Cancel
          </button>
          <button type="button" className={`btn ${confirmClass}`} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
      <button type="button" className="modal-backdrop" onClick={onClose} aria-label="Close" />
    </dialog>
  )
}
