// components/ConfirmModal.jsx
export default function ConfirmModal({ title, message, onConfirm, onClose }) {
  return (
    <div className="modal-mask" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="confirm-modal-title" style={{ maxWidth: 400 }}>
        <div className="modal-hdr">
          <div id="confirm-modal-title" className="modal-title">{title}</div>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <p className="confirm-msg">{message}</p>
        <div className="confirm-actions">
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-danger" onClick={onConfirm}>Delete</button>
        </div>
      </div>
    </div>
  )
}