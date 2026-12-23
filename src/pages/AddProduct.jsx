// pages/AddProduct.jsx
import { useState } from 'react'
import { useBatches } from '../hooks/useBatches'
import { PRODUCT_CATEGORIES, getCategoryMeta } from '../lib/productOptions'
import Toast from '../components/Toast'
import DeliveryScanner from '../components/DeliveryScanner'

function fmtDate(str) {
  if (!str) return '—'
  const d = new Date(str + 'T00:00:00')
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

export default function AddProduct() {
  const { addProduct, batches, flatBatches } = useBatches()

  const [name,     setName]     = useState('')
  const [category, setCategory] = useState('beer')
  const [quantity, setQuantity] = useState('')
  const [minStock, setMinStock] = useState('')
  const [costPerUnit, setCostPerUnit] = useState('')
  const [expiry,   setExpiry]   = useState('')
  const [loading,  setLoading]  = useState(false)
  const [toast,    setToast]    = useState(null)

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 3200)
  }

  const productHistory = batches.map((product) => ({
    id: product.productId,
    name: product.name,
    category: product.category || 'other',
    minStock: product.minStock || 0,
    costPerUnit: product.costPerUnit || 0,
    activeQuantity: product.activeQuantity || 0,
  }))

  const matchingProduct = productHistory.find(
    (product) => product.name.toLowerCase() === name.trim().toLowerCase()
  )

  const suggestions = name.trim()
    ? productHistory
        .filter((product) => product.name.toLowerCase().includes(name.trim().toLowerCase()))
        .slice(0, 5)
    : productHistory.slice(0, 5)

  const selectProduct = (product) => {
    setName(product.name)
    setCategory(product.category)
    setMinStock(product.minStock ? String(product.minStock) : '')
    setCostPerUnit(product.costPerUnit ? String(product.costPerUnit) : '')
    showToast(`${product.name} details loaded`, 'success')
  }

  const handleNameChange = (value) => {
    setName(value)

    const exact = productHistory.find(
      (product) => product.name.toLowerCase() === value.trim().toLowerCase()
    )

    if (exact) {
      setCategory(exact.category)
      setMinStock(exact.minStock ? String(exact.minStock) : '')
      setCostPerUnit(exact.costPerUnit ? String(exact.costPerUnit) : '')
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!name.trim()) return showToast('Product name is required', 'error')
    if (!quantity || Number(quantity) <= 0) return showToast('Enter a valid quantity', 'error')
    if (minStock && Number(minStock) < 0) return showToast('Minimum stock cannot be negative', 'error')
    if (costPerUnit && Number(costPerUnit) < 0) return showToast('Cost per unit cannot be negative', 'error')
    if (!expiry) return showToast('Expiry date is required', 'error')

    setLoading(true)
    try {
      await addProduct({ name, category, minStock, costPerUnit, quantity, expiryDate: expiry })
      showToast(`✅ ${name.trim()} added successfully!`)
      setName('')
      setQuantity('')
      setMinStock('')
      setCostPerUnit('')
      setExpiry('')
    } catch (err) {
      console.error(err)
      showToast('Error saving to database. Check your connection.', 'error')
    }
    setLoading(false)
  }

  // Last 5 added batches for the sidebar panel
  const recent = [...flatBatches]
    .sort((a, b) => {
      const ta = a.createdAt?.seconds || 0
      const tb = b.createdAt?.seconds || 0
      return tb - ta
    })
    .slice(0, 5)
  const selectedCategory = getCategoryMeta(category)

  return (
    <>
      <div className="page-hdr">
        <div className="page-hdr-left">
          <h1 className="page-title">Add Product</h1>
          <p className="page-subtitle">Log a new batch with its expiry date</p>
        </div>
      </div>

      <DeliveryScanner addProduct={addProduct} productHistory={productHistory} showToast={showToast} />

      <div className="add-page-grid">
        {/* ── Main form card ── */}
        <div className="form-card animate-fade-up">
          <div className="form-card-title">New Batch</div>
          <div className="form-card-sub">Fill in the details from the delivery</div>

          <form onSubmit={handleSubmit} noValidate>
            <div className="form-stack">

              {/* Product name */}
              <div className="form-field">
                <label className="form-label" htmlFor="product-name">Product Name</label>
                <input
                  id="product-name"
                  className="form-input"
                  placeholder="e.g. Stella Artois, Sauvignon Blanc…"
                  value={name}
                  onChange={e => handleNameChange(e.target.value)}
                  autoComplete="off"
                  autoFocus
                />
              </div>

              {suggestions.length > 0 && (
                <div className="product-memory">
                  <div className="product-memory-label">
                    {matchingProduct ? 'Saved product details loaded' : 'Saved products'}
                  </div>
                  <div className="product-memory-list">
                    {suggestions.map((product) => {
                      const meta = getCategoryMeta(product.category)
                      return (
                        <button
                          key={product.id}
                          type="button"
                          className={`product-memory-item${matchingProduct?.id === product.id ? ' active' : ''}`}
                          onClick={() => selectProduct(product)}
                        >
                          <span>{meta.icon}</span>
                          <strong>{product.name}</strong>
                          <small>£{Number(product.costPerUnit || 0).toFixed(2)} · min {product.minStock || 0}</small>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Category + minimum stock row */}
              <div className="form-row">
                <div className="form-field">
                  <label className="form-label" htmlFor="category">Category</label>
                  <select
                    id="category"
                    className="form-input"
                    value={category}
                    onChange={e => setCategory(e.target.value)}
                  >
                    {PRODUCT_CATEGORIES.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.icon} {item.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-field">
                  <label className="form-label" htmlFor="min-stock">Minimum Stock</label>
                  <input
                    id="min-stock"
                    className="form-input"
                    placeholder="e.g. 12"
                    type="number"
                    min="0"
                    value={minStock}
                    onChange={e => setMinStock(e.target.value)}
                  />
                </div>
              </div>

              {/* Quantity + Expiry row */}
              <div className="form-row">
                <div className="form-field">
                  <label className="form-label" htmlFor="qty">Quantity</label>
                  <input
                    id="qty"
                    className="form-input"
                    placeholder="e.g. 24"
                    type="number"
                    min="1"
                    value={quantity}
                    onChange={e => setQuantity(e.target.value)}
                  />
                </div>

                <div className="form-field">
                  <label className="form-label" htmlFor="cost">Cost Per Unit</label>
                  <input
                    id="cost"
                    className="form-input"
                    placeholder="e.g. 1.25"
                    type="number"
                    min="0"
                    step="0.01"
                    value={costPerUnit}
                    onChange={e => setCostPerUnit(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-field">
                  <label className="form-label" htmlFor="expiry">Expiry Date</label>
                  <input
                    id="expiry"
                    className="form-input"
                    type="date"
                    value={expiry}
                    onChange={e => setExpiry(e.target.value)}
                  />
                </div>
              </div>

              {/* Preview strip */}
              {name && quantity && expiry && (
                <div style={{
                  background: 'var(--amber-dim)',
                  border: '1px solid var(--amber-border)',
                  borderRadius: 'var(--r-md)',
                  padding: '12px 16px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  animation: 'fadeUp 0.2s ease',
                }}>
                  <span style={{ fontSize: '1.3rem' }}>{selectedCategory.icon}</span>
                  <div>
                    <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '0.92rem', color: 'var(--text-1)' }}>
                      {name.trim()}
                    </div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--amber)', marginTop: 2 }}>
                      {selectedCategory.label} · qty {quantity} · min {minStock || 0} · £{Number(costPerUnit || 0).toFixed(2)} each · expires {fmtDate(expiry)}
                    </div>
                  </div>
                </div>
              )}

              {/* Submit */}
              <button
                type="submit"
                className="btn btn-amber btn-lg"
                disabled={loading}
                style={{ width: '100%', justifyContent: 'center', marginTop: 4 }}
              >
                {loading
                  ? <><span className="spinner spinner-sm" style={{ borderTopColor: '#000' }} /> Saving…</>
                  : '➕  Add to Stock'}
              </button>
            </div>
          </form>
        </div>

        {/* ── Side panel ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Tips */}
          <div className="tips-card animate-fade-up" style={{ animationDelay: '80ms' }}>
            <div className="tips-title">💡 Quick Tips</div>
            <div className="tip-item">
              <span className="tip-icon">📅</span>
              Check the best-before date on the outer case, not just individual bottles.
            </div>
            <div className="tip-item">
              <span className="tip-icon">🔢</span>
              Enter total units (bottles/cans), not cases.
            </div>
            <div className="tip-item">
              <span className="tip-icon">📉</span>
              Set minimum stock to get a low-stock warning on the dashboard.
            </div>
            <div className="tip-item">
              <span className="tip-icon">£</span>
              Saved products remember their cost, category, and minimum stock next time.
            </div>
            <div className="tip-item">
              <span className="tip-icon">🔁</span>
              Add a new batch for each delivery — even if the product already exists.
            </div>
            <div className="tip-item">
              <span className="tip-icon">⚡</span>
              Red = act today. Orange = this week. Green = you're good.
            </div>
          </div>

          {/* Recent additions */}
          {recent.length > 0 && (
            <div className="animate-fade-up" style={{ animationDelay: '140ms' }}>
              <div className="recent-adds-title">Recently Added</div>
              {recent.map((b, index) => (
                <div key={`${b.productId || 'recent'}-${b.id || index}`} className="recent-item">
                  <span style={{ fontSize: '0.9rem' }}>{getCategoryMeta(b.category).icon}</span>
                  <span className="recent-name">{b.productName}</span>
                  <span className="recent-expiry">{fmtDate(b.expiryDate)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {toast && <Toast msg={toast.msg} type={toast.type} />}
    </>
  )
}
