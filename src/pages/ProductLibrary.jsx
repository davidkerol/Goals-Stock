import { useMemo, useState } from 'react'
import { useBatches } from '../hooks/useBatches'
import { PRODUCT_CATEGORIES, getCategoryMeta } from '../lib/productOptions'
import { formatMoney } from '../lib/stockInsights'
import Toast from '../components/Toast'

export default function ProductLibrary() {
  const { batches, loading, error, updateProduct } = useBatches()
  const [search, setSearch] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [draft, setDraft] = useState(null)
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState(null)

  const products = useMemo(() => {
    const q = search.trim().toLowerCase()
    const sorted = [...batches].sort((a, b) => a.name.localeCompare(b.name))

    if (!q) return sorted
    return sorted.filter((product) => product.name.toLowerCase().includes(q))
  }, [batches, search])

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 3000)
  }

  const startEdit = (product) => {
    setEditingId(product.productId)
    setDraft({
      name: product.name,
      category: product.category || 'other',
      minStock: product.minStock || '',
      costPerUnit: product.costPerUnit || '',
    })
  }

  const cancelEdit = () => {
    setEditingId(null)
    setDraft(null)
  }

  const saveProduct = async (productId) => {
    if (!draft?.name?.trim()) return showToast('Product name is required', 'error')
    if (Number(draft.minStock || 0) < 0) return showToast('Minimum stock cannot be negative', 'error')
    if (Number(draft.costPerUnit || 0) < 0) return showToast('Cost per unit cannot be negative', 'error')

    setSaving(true)
    try {
      await updateProduct(productId, draft)
      showToast('Product details updated')
      cancelEdit()
    } catch (err) {
      console.error(err)
      showToast('Could not update product details', 'error')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return (
    <div style={{ padding: 40, display: 'flex', justifyContent: 'center' }}>
      <div className="spinner" />
    </div>
  )

  if (error) return (
    <div style={{ padding: 20, color: 'var(--red)', fontFamily: 'var(--font-mono)', fontSize: '0.85rem' }}>
      Firebase error: {error}
    </div>
  )

  return (
    <>
      <div className="page-hdr">
        <div className="page-hdr-left">
          <h1 className="page-title">Product Library</h1>
          <p className="page-subtitle">Edit remembered product prices, categories, and stock levels</p>
        </div>
      </div>

      <div className="toolbar">
        <div className="search-box">
          <span className="si">🔍</span>
          <input
            className="search-input"
            placeholder="Search saved products..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
      </div>

      {products.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">📦</div>
          <div className="empty-title">No saved products</div>
          <div className="empty-body">Add stock first, then product details will appear here.</div>
        </div>
      ) : (
        <div className="product-library">
          {products.map((product) => {
            const isEditing = editingId === product.productId
            const meta = getCategoryMeta(product.category)
            const stockLabel = product.minStock > 0
              ? `${product.activeQuantity}/${product.minStock}`
              : `${product.activeQuantity} active`

            return (
              <section className="product-row" key={product.productId}>
                {isEditing ? (
                  <>
                    <div className="product-edit-grid">
                      <div className="form-field">
                        <label className="form-label" htmlFor={`name-${product.productId}`}>Product Name</label>
                        <input
                          id={`name-${product.productId}`}
                          className="form-input"
                          value={draft.name}
                          onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
                        />
                      </div>

                      <div className="form-field">
                        <label className="form-label" htmlFor={`category-${product.productId}`}>Category</label>
                        <select
                          id={`category-${product.productId}`}
                          className="form-input"
                          value={draft.category}
                          onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value }))}
                        >
                          {PRODUCT_CATEGORIES.map((item) => (
                            <option key={item.value} value={item.value}>{item.icon} {item.label}</option>
                          ))}
                        </select>
                      </div>

                      <div className="form-field">
                        <label className="form-label" htmlFor={`min-${product.productId}`}>Minimum Stock</label>
                        <input
                          id={`min-${product.productId}`}
                          className="form-input"
                          type="number"
                          min="0"
                          value={draft.minStock}
                          onChange={(event) => setDraft((current) => ({ ...current, minStock: event.target.value }))}
                        />
                      </div>

                      <div className="form-field">
                        <label className="form-label" htmlFor={`cost-${product.productId}`}>Cost Per Unit</label>
                        <input
                          id={`cost-${product.productId}`}
                          className="form-input"
                          type="number"
                          min="0"
                          step="0.01"
                          value={draft.costPerUnit}
                          onChange={(event) => setDraft((current) => ({ ...current, costPerUnit: event.target.value }))}
                        />
                      </div>
                    </div>

                    <div className="product-actions">
                      <button className="btn btn-ghost btn-sm" type="button" onClick={cancelEdit}>Cancel</button>
                      <button className="btn btn-amber btn-sm" type="button" disabled={saving} onClick={() => saveProduct(product.productId)}>
                        {saving ? 'Saving...' : 'Save'}
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="product-main">
                      <span className="product-icon">{meta.icon}</span>
                      <div>
                        <h2>{product.name}</h2>
                        <p>{meta.label} · {product.batches.length} batch{product.batches.length !== 1 ? 'es' : ''}</p>
                      </div>
                    </div>

                    <div className="product-metrics">
                      <div>
                        <span>Remembered price</span>
                        <strong>{formatMoney(product.costPerUnit)}</strong>
                      </div>
                      <div>
                        <span>Stock level</span>
                        <strong>{stockLabel}</strong>
                      </div>
                      <div>
                        <span>Status</span>
                        <strong>{product.isLowStock ? 'Low stock' : 'OK'}</strong>
                      </div>
                    </div>

                    <button className="btn btn-ghost btn-sm" type="button" onClick={() => startEdit(product)}>
                      Edit Details
                    </button>
                  </>
                )}
              </section>
            )
          })}
        </div>
      )}

      {toast && <Toast msg={toast.msg} type={toast.type} />}
    </>
  )
}
