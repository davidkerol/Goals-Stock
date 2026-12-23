import { normalizeEposSales } from './eposAdapters.js'

function buildHeaders(apiToken) {
  const headers = { 'Content-Type': 'application/json' }
  if (apiToken) headers.Authorization = `Bearer ${apiToken}`
  return headers
}

function buildUrl(apiUrl, since) {
  if (!apiUrl) throw new Error('EPOS API URL is not configured')
  const trimmed = apiUrl.trim().replace(/\/+$/, '')
  const url = new URL(trimmed)
  if (since) {
    url.searchParams.set('since', since instanceof Date ? since.toISOString() : String(since))
  }
  return url.toString()
}

export async function fetchEposSales(apiUrl, apiToken, vendor = 'custom', since) {
  const url = buildUrl(apiUrl, since)
  const response = await fetch(url, {
    headers: buildHeaders(apiToken),
  })

  if (!response.ok) {
    throw new Error(`EPOS sales request failed with status ${response.status}`)
  }

  const payload = await response.json()
  return normalizeEposSales(vendor, payload)
}
