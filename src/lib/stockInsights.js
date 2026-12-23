import { CRITICAL_DAYS, WARNING_DAYS, getExpiryStatus } from './expiryStatus'

export function formatMoney(value) {
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
  }).format(Number(value || 0))
}

export function batchValue(batch) {
  return Number(batch.quantity || 0) * Number(batch.costPerUnit || 0)
}

export function uniqueLowStockProducts(batches) {
  const products = new Map()

  batches
    .filter((batch) => batch.status === 'active' && batch.isLowStock)
    .forEach((batch) => products.set(batch.productId, batch))

  return [...products.values()].sort((a, b) =>
    Number(a.productActiveQuantity || 0) - Number(b.productActiveQuantity || 0)
  )
}

export function getStockInsights(flatBatches, thresholds) {
  const active = flatBatches.filter((batch) => batch.status === 'active')
  const expired = active
    .filter((batch) => getExpiryStatus(batch.daysLeft, thresholds) === 'expired')
    .sort((a, b) => a.daysLeft - b.daysLeft)
  const critical = active
    .filter((batch) => getExpiryStatus(batch.daysLeft, thresholds) === 'critical')
    .sort((a, b) => a.daysLeft - b.daysLeft)
  const warning = active
    .filter((batch) => getExpiryStatus(batch.daysLeft, thresholds) === 'warning')
    .sort((a, b) => a.daysLeft - b.daysLeft)
  const lowStock = uniqueLowStockProducts(active)
  const actionRows = [
    ...expired.map((batch) => ({ batch, priority: 'Expired', action: 'Remove from sale' })),
    ...critical.map((batch) => ({ batch, priority: `Under ${CRITICAL_DAYS} days`, action: 'Use first / review today' })),
    ...warning.map((batch) => ({ batch, priority: `Under ${WARNING_DAYS} days`, action: 'Plan usage before expiry' })),
    ...lowStock.map((batch) => ({ batch, priority: 'Low stock', action: 'Check reorder level' })),
  ]

  return {
    active,
    expired,
    critical,
    warning,
    lowStock,
    actionRows,
    totals: {
      active: active.length,
      expired: expired.length,
      critical: critical.length,
      warning: warning.length,
      lowStock: lowStock.length,
      actionItems: actionRows.length,
      expiredValue: expired.reduce((sum, batch) => sum + batchValue(batch), 0),
      criticalValue: critical.reduce((sum, batch) => sum + batchValue(batch), 0),
      warningValue: warning.reduce((sum, batch) => sum + batchValue(batch), 0),
    },
  }
}
