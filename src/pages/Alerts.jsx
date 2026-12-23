// pages/Alerts.jsx
import { useMemo } from 'react'
import { useBatches } from '../hooks/useBatches'
import { useVenueSettings } from '../hooks/useVenueSettings'
import { getExpiryStatus, getExpiryThresholds } from '../lib/expiryStatus'
import { getCategoryMeta } from '../lib/productOptions'
import { formatMoney, getStockInsights } from '../lib/stockInsights'
import { Link } from 'react-router-dom'

function fmtDate(str) {
  if (!str) return '—'
  const d = new Date(str + 'T00:00:00')
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

function daysLabel(days) {
  if (days < 0)  return `Expired ${Math.abs(days)} day${Math.abs(days) !== 1 ? 's' : ''} ago`
  if (days === 0) return 'Expires TODAY'
  if (days === 1) return 'Expires TOMORROW'
  return `${days} days`
}

function uniqueLowStockProducts(batches) {
  const products = new Map()

  batches
    .filter((b) => b.status === 'active' && b.isLowStock)
    .forEach((b) => products.set(b.productId, b))

  return [...products.values()].sort((a, b) =>
    (a.productActiveQuantity || 0) - (b.productActiveQuantity || 0)
  )
}

export default function Alerts() {
  const { flatBatches, loading } = useBatches()
  const { settings: venueSettings } = useVenueSettings()
  const thresholds = useMemo(() => getExpiryThresholds(venueSettings), [venueSettings])
  const insights = getStockInsights(flatBatches, thresholds)

  const { expired, critical, warning, lowStock } = useMemo(() => {
    const active = flatBatches.filter(b => b.status === 'active')
    return {
      expired:  active.filter(b => b.daysLeft < 0).sort((a,b) => a.daysLeft - b.daysLeft),
      critical: active.filter(b => getExpiryStatus(b.daysLeft, thresholds) === 'critical').sort((a,b) => a.daysLeft - b.daysLeft),
      warning:  active.filter(b => getExpiryStatus(b.daysLeft, thresholds) === 'warning').sort((a,b) => a.daysLeft - b.daysLeft),
      lowStock: uniqueLowStockProducts(active),
    }
  }, [flatBatches, thresholds])

  const total = expired.length + critical.length + warning.length + lowStock.length

  // Summary string for the subtitle
  const parts = []
  if (expired.length)  parts.push(`${expired.length} expired`)
  if (critical.length) parts.push(`${critical.length} critical`)
  if (warning.length)  parts.push(`${warning.length} warning`)
  if (lowStock.length) parts.push(`${lowStock.length} low stock`)
  const subtitle = parts.length ? parts.join(' · ') : 'All stock looks good'

  if (loading) return (
    <div style={{ padding: 40, display: 'flex', justifyContent: 'center' }}>
      <div className="spinner" />
    </div>
  )

  return (
    <>
      <div className="page-hdr">
        <div className="page-hdr-left">
          <h1 className="page-title">Alerts</h1>
          <p className="page-subtitle">{subtitle}</p>
        </div>
      </div>

      <section className="alert-banner animate-fade-up">
        <div>
          <strong>Today:</strong> {critical.length} critical, {warning.length} warning, {lowStock.length} low stock
        </div>
        <div>
          Risk value: {formatMoney(insights.totals.expiredValue + insights.totals.criticalValue + insights.totals.warningValue)}
        </div>
      </section>

      {total === 0 ? (
        <div className="empty-state animate-fade-in">
          <div className="empty-icon">🎉</div>
          <div className="empty-title">All clear!</div>
          <div className="empty-body">
            No stock is expiring within the next {thresholds.warningDays} days. Check back later or visit the dashboard.
          </div>
          <Link to="/" className="btn btn-amber">Go to Dashboard</Link>
        </div>
      ) : (
        <>
          {/* EXPIRED */}
          {expired.length > 0 && (
            <div className="alert-zone">
              <div className="zone-header">
                <span className="zone-label" style={{ color: 'var(--red)' }}>⛔ Expired</span>
                <div className="zone-divider" />
                <span className="zone-count">{expired.length} item{expired.length !== 1 ? 's' : ''}</span>
              </div>
              {expired.map((b, i) => (
                <AlertRow key={b.batchKey || `${b.productId}-${b.id}`} batch={b} urgency="crit" i={i} />
              ))}
            </div>
          )}

          {/* CRITICAL */}
          {critical.length > 0 && (
            <div className="alert-zone">
              <div className="zone-header">
                <span className="zone-label" style={{ color: 'var(--red)' }}>🔴 Critical — expires in less than {thresholds.criticalDays} days</span>
                <div className="zone-divider" />
                <span className="zone-count">{critical.length} item{critical.length !== 1 ? 's' : ''}</span>
              </div>
              {critical.map((b, i) => (
                <AlertRow key={b.batchKey || `${b.productId}-${b.id}`} batch={b} urgency="crit" i={i} />
              ))}
            </div>
          )}

          {/* WARNING */}
          {warning.length > 0 && (
            <div className="alert-zone">
              <div className="zone-header">
                <span className="zone-label" style={{ color: 'var(--orange)' }}>🟠 Warning — expires in less than {thresholds.warningDays} days</span>
                <div className="zone-divider" />
                <span className="zone-count">{warning.length} item{warning.length !== 1 ? 's' : ''}</span>
              </div>
              {warning.map((b, i) => (
                <AlertRow key={b.batchKey || `${b.productId}-${b.id}`} batch={b} urgency="warn" i={i} />
              ))}
            </div>
          )}

          {/* LOW STOCK */}
          {lowStock.length > 0 && (
            <div className="alert-zone">
              <div className="zone-header">
                <span className="zone-label" style={{ color: 'var(--amber)' }}>📉 Low stock</span>
                <div className="zone-divider" />
                <span className="zone-count">{lowStock.length} product{lowStock.length !== 1 ? 's' : ''}</span>
              </div>
              {lowStock.map((b, i) => (
                <LowStockRow key={b.productId} batch={b} i={i} />
              ))}
            </div>
          )}

          {/* Action prompt */}
          <div style={{
            marginTop: 28,
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--r-lg)',
            padding: '18px 22px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            flexWrap: 'wrap',
            animation: 'fadeUp 0.4s ease both',
            animationDelay: '200ms',
          }}>
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, color: 'var(--text-1)', fontSize: '0.92rem' }}>
                Need to remove stock?
              </div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--text-3)', marginTop: 3 }}>
                Mark batches as used or thrown away on the Dashboard
              </div>
            </div>
            <Link to="/" className="btn btn-amber btn-sm">Go to Dashboard →</Link>
          </div>
        </>
      )}
    </>
  )
}

function AlertRow({ batch: b, urgency, i }) {
  return (
    <div
      className={`alert-card ${urgency}`}
      style={{ animationDelay: `${i * 50}ms` }}
    >
      <div className="alert-dot" />
      <div className="alert-info">
        <div className="alert-name">{b.productName}</div>
        <div className="alert-meta">
          qty {b.quantity} · expires {fmtDate(b.expiryDate)}
        </div>
      </div>
      <div className="alert-right">
        <div className="alert-days">{Math.abs(b.daysLeft)}{b.daysLeft >= 0 ? 'd' : 'd'}</div>
        <div className="alert-days-label">{daysLabel(b.daysLeft)}</div>
      </div>
    </div>
  )
}

function LowStockRow({ batch: b, i }) {
  const category = getCategoryMeta(b.category)

  return (
    <div
      className="alert-card warn"
      style={{ animationDelay: `${i * 50}ms` }}
    >
      <div className="alert-dot" />
      <div className="alert-info">
        <div className="alert-name">{category.icon} {b.productName}</div>
        <div className="alert-meta">
          {category.label} · active stock {b.productActiveQuantity || 0} · minimum {b.minStock || 0}
        </div>
      </div>
      <div className="alert-right">
        <div className="alert-days">{b.productActiveQuantity || 0}</div>
        <div className="alert-days-label">in stock</div>
      </div>
    </div>
  )
}
