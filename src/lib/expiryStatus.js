export const DEFAULT_THRESHOLDS = {
  criticalDays: 7,
  warningDays: 30,
}

export const CRITICAL_DAYS = DEFAULT_THRESHOLDS.criticalDays
export const WARNING_DAYS = DEFAULT_THRESHOLDS.warningDays

export function getExpiryThresholds(settings = {}) {
  const criticalDays = Number(settings?.criticalDays ?? CRITICAL_DAYS)
  const warningDays = Number(settings?.warningDays ?? WARNING_DAYS)
  return {
    criticalDays: Math.max(1, criticalDays),
    warningDays: Math.max(criticalDays + 1, warningDays),
  }
}

export function getExpiryStatus(daysLeft, thresholds = DEFAULT_THRESHOLDS) {
  if (daysLeft < 0) return 'expired'
  if (daysLeft < thresholds.criticalDays) return 'critical'
  if (daysLeft < thresholds.warningDays) return 'warning'
  return 'safe'
}
