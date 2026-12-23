import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useBatches } from '../hooks/useBatches'
import { useVenueSettings } from '../hooks/useVenueSettings'
import { getCategoryMeta } from '../lib/productOptions'
import { getExpiryThresholds} from '../lib/expiryStatus'
import { formatMoney, getStockInsights } from '../lib/stockInsights'
import Toast from '../components/Toast'
import DeliveryScanner from '../components/DeliveryScanner'

function fmtDate(str) {
  if (!str) return '-'
  const date = new Date(str + 'T00:00:00')
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

function exportActionSheet(rows, settings) {
  const header = 'Priority,Action,Product,Category,Quantity,Expiry Date,Days Left,Stock Level,Value\n'
  const body = rows.map(({ batch, priority, action }) => {
    const category = getCategoryMeta(batch.category).label
    const stock = batch.minStock ? `${batch.productActiveQuantity || 0}/${batch.minStock}` : ''
    const value = Number(batch.batchValue || 0).toFixed(2)

    return [
      priority,
      action,
      `"${batch.productName}"`,
      category,
      batch.quantity || '',
      batch.expiryDate || '',
      batch.daysLeft ?? '',
      stock,
      value,
    ].join(',')
  }).join('\n')

  const blob = new Blob([header + body], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${settings.displayTitle || 'goalsstock'}-action-sheet-${new Date().toISOString().slice(0, 10)}.csv`
  link.click()
  URL.revokeObjectURL(url)
}

export default function ManagerSummary() {
  const { flatBatches, loading, error, addProduct, syncEposSales } = useBatches()
  const { settings, saveSettings } = useVenueSettings()
  const thresholds = useMemo(() => getExpiryThresholds(settings), [settings])
  const [toast, setToast] = useState(null)
  const [syncing, setSyncing] = useState(false)
  const insights = getStockInsights(flatBatches, thresholds)
  const { totals, actionRows } = insights
  const showToast = (msg, type = 'success') => {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 3200)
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
      <div className="page-hdr print-hide">
        <div className="page-hdr-left">
          <h1 className="page-title">Manager Summary</h1>
          <p className="page-subtitle">
            {settings.venueName} · {totals.actionItems} action item{totals.actionItems !== 1 ? 's' : ''} today
          </p>
        </div>
        <div className="page-hdr-actions">
          {settings.eposApiUrl && (
            <button className="btn btn-primary btn-sm" type="button" disabled={syncing} onClick={async () => {
              setSyncing(true)
              try {
                const synced = await syncEposSales({
                  vendor: settings.eposVendor || 'custom',
                  apiUrl: settings.eposApiUrl,
                  apiToken: settings.eposApiToken,
                  since: settings.lastEposSyncAt,
                })
                await saveSettings({ lastEposSyncAt: new Date().toISOString()})
                showToast(synced.length ? `Synced ${synced.length} EPOS sale${synced.length !== 1 ? 's' : ''}` : 'No new EPOS sales found')
              } catch (err) {
                console.error(err)
                showToast(err.message || 'Could not sync EPOS sales', 'error')
              } finally {
                setSyncing(false)
              }
            }}>
              {syncing ? 'Syncing...' : 'Sync EPOS Sales'}
            </button>
          )}
          <button className="btn btn-ghost btn-sm" onClick={() => exportActionSheet(actionRows, settings)}>
            Export Action Sheet
          </button>
          <button className="btn btn-amber btn-sm" onClick={() => window.print()}>
            Print Checklist
          </button>
        </div>
      </div>

      <DeliveryScanner addProduct={addProduct} showToast={showToast} />

      <section className="manager-hero">
        <div>
          <div className="manager-kicker">{settings.region || 'Regional review'}</div>
          <h2>{settings.displayTitle || 'GoalsStock'} - {settings.venueName}</h2>
          <p>
            A daily stock-risk view for expiry control, low-stock action, and cleaner handovers.
          </p>
        </div>
        <div className="manager-hero-score">
          <span>{totals.actionItems}</span>
          <small>items needing action</small>
        </div>
      </section>

      <div className="summary-grid">
        <div className="summary-card crit">
          <span>Expired Stock</span>
          <strong>{totals.expired}</strong>
          <small>{formatMoney(totals.expiredValue)} already at risk</small>
        </div>
        <div className="summary-card crit">
          <span>Critical &lt;{thresholds.criticalDays}d</span>
          <strong>{totals.critical}</strong>
          <small>{formatMoney(totals.criticalValue)} priority value</small>
        </div>
        <div className="summary-card warn">
          <span>Warning &lt;{thresholds.warningDays}d</span>
          <strong>{totals.warning}</strong>
          <small>{formatMoney(totals.warningValue)} upcoming risk</small>
        </div>
        <div className="summary-card stock">
          <span>Low Stock</span>
          <strong>{totals.lowStock}</strong>
          <small>products at or below minimum</small>
        </div>
      </div>

      <section className="risk-strip">
        <div>
          <span>Total value already expired</span>
          <strong>{formatMoney(totals.expiredValue)}</strong>
        </div>
        <div>
          <span>Value at risk under {thresholds.criticalDays} days</span>
          <strong>{formatMoney(totals.criticalValue)}</strong>
        </div>
        <div>
          <span>Value at risk under {thresholds.warningDays} days</span>
          <strong>{formatMoney(totals.warningValue)}</strong>
        </div>
      </section>

      <section className="action-sheet">
        <div className="section-head">
          <div>
            <h3>Today’s Action List</h3>
            <p>Priority order for staff handover and manager review</p>
          </div>
          <Link to="/add" className="btn btn-ghost btn-sm print-hide">Add Stock</Link>
        </div>

        {actionRows.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">✓</div>
            <div className="empty-title">No action needed</div>
            <div className="empty-body">No expiry or low-stock items are currently flagged.</div>
          </div>
        ) : (
          <div className="action-table">
            <div className="action-row action-head">
              <span>Priority</span>
              <span>Product</span>
              <span>Qty</span>
              <span>Expiry</span>
              <span>Action</span>
              <span>Value</span>
            </div>
            {actionRows.map(({ batch, priority, action }, index) => {
              const category = getCategoryMeta(batch.category)
              return (
                <div className="action-row" key={`${priority}-${batch.id || batch.productId}-${index}`}>
                  <span><strong>{priority}</strong></span>
                  <span>
                    <b>{category.icon} {batch.productName}</b>
                    <small>{category.label}</small>
                  </span>
                  <span>{batch.quantity || batch.productActiveQuantity || 0}</span>
                  <span>{batch.expiryDate ? fmtDate(batch.expiryDate) : '-'}</span>
                  <span>{action}</span>
                  <span>{formatMoney(batch.batchValue)}</span>
                </div>
              )
            })}
          </div>
        )}
      </section>
      {toast && <Toast msg={toast.msg} type={toast.type} />}
    </>
  )
}
