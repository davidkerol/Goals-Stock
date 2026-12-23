// components/EditModal.jsx
import { useState } from 'react'

export default function EditModal({ batch, onSave, onClose }) {
  const [quantity, setQuantity] = useState(String(batch.quantity))
  const [expiry,   setExpiry]   = useState(batch.expiryDate || '')
  const [saving,   setSaving]   = useState(false)

  const handleSave = async () => {
    if (!quantity || Number(quantity) <= 0) return alert('Enter a valid quantity')
    if (!expiry) return alert('Expiry date is required')
    setSaving(true)
    await onSave({ quantity: Number(quantity), expiryDate: expiry })
    setSaving(false)
  }

  return (
    <div className="modal-mask" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="edit-modal-title">
        <div className="modal-hdr">
          <div>
            <div id="edit-modal-title" className="modal-title">Edit Batch</div>
            <div className="modal-sub">{batch.productName}</div>
          </div>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="form-stack">
          <div className="form-row">
            <div className="form-field">
              <label className="form-label">Quantity</label>
              <input
                className="form-input"
                type="number"
                min="1"
                value={quantity}
                onChange={e => setQuantity(e.target.value)}
                autoFocus
              />
            </div>
            <div className="form-field">
              <label className="form-label">Expiry Date</label>
              <input
                className="form-input"
                type="date"
                value={expiry}
                onChange={e => setExpiry(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="form-actions">
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-amber" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving…' : '💾  Save Changes'}
          </button>
        </div>
      </div>
    </div>
  )
}