// pages/Dashboard.jsx
import { useState, useMemo } from 'react'
import { useBatches } from '../hooks/useBatches'
import { useVenueSettings } from '../hooks/useVenueSettings'
import { getExpiryStatus, getExpiryThresholds } from '../lib/expiryStatus'
import { PRODUCT_CATEGORIES, getCategoryMeta } from '../lib/productOptions'
import { formatMoney, getStockInsights } from '../lib/stockInsights'
import EditModal    from '../components/EditModal'
import ConfirmModal from '../components/ConfirmModal'
import Toast        from '../components/Toast'

function fmtDate(str) {
  if (!str) return '—'
  const d = new Date(str + 'T00:00:00')
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

function daysLabel(days) {
  if (days < 0)  return `Expired ${Math.abs(days)}d ago`
  if (days === 0) return 'Expires TODAY'
  if (days === 1) return 'Tomorrow'
  return `${days} days left`
}

export default function Dashboard() {
  const { flatBatches, loading, error, deleteBatch, markBatch, editBatch } = useBatches()
  const { settings: venueSettings } = useVenueSettings()

  const [search,    setSearch]    = useState('')
  const [filter,    setFilter]    = useState('all')   // all | critical | warning | safe | expired
  const [category,  setCategory]  = useState('all')
  const [sortBy,    setSortBy]    = useState('expiryAsc')
  const [showUsed,  setShowUsed]  = useState(false)

  const [editTarget,    setEditTarget]    = useState(null)  // batch object
  const [deleteTarget,  setDeleteTarget]  = useState(null)  // batch object
  const [toast,         setToast]         = useState(null)

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 3000)
  }

  const thresholds = useMemo(() => getExpiryThresholds(venueSettings), [venueSettings])

  // ── Stats ────────────────────────────────────────────────────────────────
  const active = flatBatches.filter(b => b.status === 'active')
  const insights = getStockInsights(flatBatches, thresholds)
  const stats = {
    total:    active.length,
    expired:  active.filter(b => getExpiryStatus(b.daysLeft, thresholds) === 'expired').length,
    critical: active.filter(b => getExpiryStatus(b.daysLeft, thresholds) === 'critical').length,
    warning:  active.filter(b => getExpiryStatus(b.daysLeft, thresholds) === 'warning').length,
    safe:     active.filter(b => getExpiryStatus(b.daysLeft, thresholds) === 'safe').length,
    lowStock: insights.lowStock.length,
  }

  const sortLabels = {
    expiryAsc:  'Expiry soonest first',
    expiryDesc: 'Expiry latest first',
    nameAsc:    'Product A–Z',
    nameDesc:   'Product Z–A',
  }

  // ── Filtered flat list ───────────────────────────────────────────────────
  const visible = useMemo(() => {
    let list = flatBatches

    if (!showUsed) list = list.filter(b => b.status === 'active')

    if (search.trim()) {
      const q = search.toLowerCase()
      list = list.filter(b => b.productName?.toLowerCase().includes(q))
    }

    if (category !== 'all') {
      list = list.filter(b => b.category === category)
    }

    if (filter === 'low-stock') {
      list = list.filter(b => b.isLowStock)
    } else if (filter !== 'all') {
      list = list.filter(b => getExpiryStatus(b.daysLeft, thresholds) === filter)
    }

    return list.slice().sort((a, b) => {
      if (sortBy === 'nameAsc' || sortBy === 'nameDesc') {
        const diff = a.productName.localeCompare(b.productName, undefined, { sensitivity: 'base' })
        return sortBy === 'nameAsc' ? diff : -diff
      }

      const aDays = typeof a.daysLeft === 'number' ? a.daysLeft : Infinity
      const bDays = typeof b.daysLeft === 'number' ? b.daysLeft : Infinity
      if (aDays !== bDays) {
        return sortBy === 'expiryDesc' ? bDays - aDays : aDays - bDays
      }

      return a.productName.localeCompare(b.productName, undefined, { sensitivity: 'base' })
    })
  }, [flatBatches, search, category, filter, showUsed, sortBy, thresholds])

  const visibleCounts = useMemo(() => {
    return visible.reduce((counts, batch) => {
      const status = getExpiryStatus(batch.daysLeft, thresholds)
      counts[status] = (counts[status] || 0) + 1
      return counts
    }, {})
  }, [visible, thresholds])

  // ── Handlers ─────────────────────────────────────────────────────────────
  const handleDelete = async () => {
    if (!deleteTarget) return
    await deleteBatch(deleteTarget.productId, deleteTarget.id)
    setDeleteTarget(null)
    showToast('Batch deleted')
  }

  const handleMark = async (batch, status) => {
    await markBatch(batch.productId, batch.id, status)
    showToast(status === 'used' ? '✅ Marked as used' : '🗑️ Marked as thrown away')
  }

  const handleEdit = async (updates) => {
    await editBatch(editTarget.productId, editTarget.id, updates)
    setEditTarget(null)
    showToast('Batch updated')
  }

  // ── Export CSV ────────────────────────────────────────────────────────────
  const exportCSV = () => {
    const header = 'Product,Category,Quantity,Minimum Stock,Active Stock,Cost Per Unit,Batch Value,Expiry Date,Days Left,Status,Low Stock\n'
    const rows = visible.map(b =>
      `"${b.productName}",${getCategoryMeta(b.category).label},${b.quantity},${b.minStock || 0},${b.productActiveQuantity || 0},${b.costPerUnit || 0},${b.batchValue || 0},${b.expiryDate},${b.daysLeft},${b.status},${b.isLowStock ? 'yes' : 'no'}`
    ).join('\n')
    const blob = new Blob([header + rows], { type: 'text/csv' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a'); a.href = url
    a.download = `stock-${new Date().toISOString().slice(0,10)}.csv`
    a.click(); URL.revokeObjectURL(url)
    showToast('📥 CSV exported')
  }

  if (error) return (
    <div style={{ padding: 20, color: 'var(--red)', fontFamily: 'var(--font-mono)', fontSize: '0.85rem' }}>
      ⚠️ Firebase error: {error}<br/>
      Check your Firestore rules and connection.
    </div>
  )

  return (
    <>
      {/* ── Header ── */}
      <div className="page-hdr">
        <div className="page-hdr-left">
          <h1 className="page-title">Stock Dashboard</h1>
          <p className="page-subtitle">
            {loading
              ? 'Loading stock…'
              : `${visible.length} ${visible.length === 1 ? 'item' : 'items'} · ${sortLabels[sortBy]}`}
          </p>
        </div>
        <div className="page-hdr-actions">
          <button className="btn btn-ghost btn-sm" onClick={exportCSV} title="Export current view to CSV">
            📥 Export CSV
          </button>
        </div>
      </div>

      <section className="alert-banner animate-fade-up">
        <div>
          <strong>Today:</strong> {stats.critical} critical, {stats.warning} warning, {stats.lowStock} low stock
        </div>
        <div>
          Risk value: {formatMoney(insights.totals.expiredValue + insights.totals.criticalValue + insights.totals.warningValue)}
        </div>
      </section>

      {/* ── Stat cards ── */}
      <div className="stats-row stagger">
        <div className="stat-card total animate-fade-up">
          <div className="stat-label">Total Active</div>
          <div className="stat-num">{loading ? '—' : stats.total}</div>
          <div className="stat-sub">batches in stock</div>
        </div>
        <div className="stat-card crit animate-fade-up">
          <div className="stat-label">Critical &lt;{thresholds.criticalDays}d</div>
          <div className="stat-num">{loading ? '—' : stats.critical}</div>
          <div className="stat-sub">need action now</div>
        </div>
        <div className="stat-card warn animate-fade-up">
          <div className="stat-label">Warning &lt;{thresholds.warningDays}d</div>
          <div className="stat-num">{loading ? '—' : stats.warning}</div>
          <div className="stat-sub">expiring soon</div>
        </div>
        <div className="stat-card safe animate-fade-up">
          <div className="stat-label">Safe</div>
          <div className="stat-num">{loading ? '—' : stats.safe}</div>
          <div className="stat-sub">{thresholds.warningDays}+ days left</div>
        </div>
        <div className="stat-card stock animate-fade-up">
          <div className="stat-label">Low Stock</div>
          <div className="stat-num">{loading ? '—' : stats.lowStock}</div>
          <div className="stat-sub">products at minimum</div>
        </div>
      </div>

      {/* ── Toolbar ── */}
      <div className="toolbar">
        <div className="search-box">
          <span className="si">🔍</span>
          <input
            className="search-input"
            placeholder="Search products…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        <select className="filter-pill" value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="all">All statuses ({stats.total})</option>
          <option value="expired">⚫ Expired ({stats.expired})</option>
          <option value="critical">🔴 Critical (&lt;{thresholds.criticalDays}d) ({stats.critical})</option>
          <option value="warning">🟠 Warning (&lt;{thresholds.warningDays}d) ({stats.warning})</option>
          <option value="safe">🟢 Safe ({stats.safe})</option>
          <option value="low-stock">📉 Low stock ({stats.lowStock})</option>
        </select>

        <select className="filter-pill" value={category} onChange={e => setCategory(e.target.value)}>
          <option value="all">All categories</option>
          {PRODUCT_CATEGORIES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.icon} {item.label}
            </option>
          ))}
        </select>

        <select className="filter-pill" value={sortBy} onChange={e => setSortBy(e.target.value)}>
          <option value="expiryAsc">Expiry soonest</option>
          <option value="expiryDesc">Expiry latest</option>
          <option value="nameAsc">Product A–Z</option>
          <option value="nameDesc">Product Z–A</option>
        </select>

        <button
          className={`btn btn-sm ${showUsed ? 'btn-amber' : 'btn-ghost'}`}
          onClick={() => setShowUsed(v => !v)}
          title="Toggle used/thrown batches"
        >
          {showUsed ? '👁 Hide used' : '👁 Show used'}
        </button>
      </div>

      {/* ── Batch list ── */}
      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {[1,2,3,4].map(i => (
            <div key={i} className="skeleton" style={{ height: 72, borderRadius: 'var(--r-lg)', animationDelay: `${i*80}ms` }} />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">📦</div>
          <div className="empty-title">
            {search || filter !== 'all' || category !== 'all' ? 'No matching batches' : 'No active stock'}
          </div>
          <div className="empty-body">
            {search || filter !== 'all' || category !== 'all'
              ? 'Try adjusting your search or filter.'
              : 'Add your first product to start tracking expiry dates.'
            }
          </div>
        </div>
      ) : (
        <div className="batch-list stagger">
          {visible.map((b, i) => {
            const status = getExpiryStatus(b.daysLeft, thresholds)
            const isInactive = b.status !== 'active'
            const categoryMeta = getCategoryMeta(b.category)
            const previousStatus = i > 0 ? getExpiryStatus(visible[i - 1].daysLeft, thresholds) : null
            const showSection = (sortBy === 'expiryAsc' || sortBy === 'expiryDesc') && status !== previousStatus
            const sectionLabel = status === 'expired'
              ? 'Expired'
              : status === 'critical'
                ? 'Critical'
                : status === 'warning'
                  ? 'Warning'
                  : 'Safe'
            const batchKey = b.batchKey || `${b.productId}-${b.id}`

            return (
              <div key={batchKey} className="batch-group">
                {showSection && (
                  <div className={`batch-section-header batch-section-${status}`}>
                    <span className="section-label">{sectionLabel}</span>
                    <span className="section-count">{visibleCounts[status] || 0} item{(visibleCounts[status] || 0) !== 1 ? 's' : ''}</span>
                  </div>
                )}

                <div
                  className={`batch-card status-${status} animate-fade-up`}
                  style={{ animationDelay: `${Math.min(i, 7) * 50}ms`, opacity: isInactive ? 0.55 : 1 }}
                >
                  <div className="batch-card-inner">
                    <div className="batch-accent" />

                    <div className="batch-body">
                      <div className="batch-product-name">{b.productName}</div>
                      <div className="batch-chips">
                        <span className="chip chip-category">{categoryMeta.icon} {categoryMeta.label}</span>
                        <span className="chip chip-qty">× {b.quantity}</span>
                        {b.minStock > 0 && (
                          <span className={`chip ${b.isLowStock ? 'chip-low' : 'chip-stock'}`}>
                            stock {b.productActiveQuantity}/{b.minStock}
                          </span>
                        )}
                        {b.costPerUnit > 0 && <span className="chip chip-value">{formatMoney(b.batchValue)}</span>}
                        {b.isLowStock && <span className="badge badge-low">Low stock</span>}
                        {isInactive && (
                          <span className="chip" style={{ background: 'var(--surface-3)', color: 'var(--text-3)' }}>
                            {b.status}
                          </span>
                        )}
                        <span className={`badge badge-${status === 'expired' ? 'expired' : status === 'critical' ? 'crit' : status === 'warning' ? 'warn' : 'safe'}`}>
                          {status}
                        </span>
                      </div>
                    </div>

                    <div className="batch-right">
                      <div className="expiry-block">
                        <div className="expiry-date">{fmtDate(b.expiryDate)}</div>
                        <div className="expiry-tag">{daysLabel(b.daysLeft)}</div>
                      </div>

                      <div className="card-actions">
                        <button
                          className="btn btn-ghost btn-sm btn-icon"
                          title="Edit batch"
                          onClick={() => setEditTarget(b)}
                        >✏️</button>

                        {b.status === 'active' && (
                          <button
                            className="btn btn-success btn-sm btn-icon"
                            title="Mark as used"
                            onClick={() => handleMark(b, 'used')}
                          >✅</button>
                        )}

                        {b.status === 'active' && (
                          <button
                            className="btn btn-ghost btn-sm btn-icon"
                            title="Mark as thrown away"
                            onClick={() => handleMark(b, 'thrown')}
                          >🚮</button>
                        )}

                        <button
                          className="btn btn-danger btn-sm btn-icon"
                          title="Delete batch"
                          onClick={() => setDeleteTarget(b)}
                        >🗑</button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* ── Modals ── */}
      {editTarget && (
        <EditModal
          batch={editTarget}
          onSave={handleEdit}
          onClose={() => setEditTarget(null)}
        />
      )}

      {deleteTarget && (
        <ConfirmModal
          title="Delete batch?"
          message={`This will permanently remove the ${deleteTarget.productName} batch (qty: ${deleteTarget.quantity}, expires ${fmtDate(deleteTarget.expiryDate)}).`}
          onConfirm={handleDelete}
          onClose={() => setDeleteTarget(null)}
        />
      )}

      {toast && <Toast msg={toast.msg} type={toast.type} />}
    </>
  )
}
