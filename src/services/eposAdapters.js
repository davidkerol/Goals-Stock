export const EPOS_VENDOR_OPTIONS = [
  { value: 'custom', label: 'Custom API' },
  { value: 'square', label: 'Square' },
]

function parseQuantity(value) {
  if (value == null) return null
  const normalized = String(value).trim().replace(/,/g, '.')
  const number = Number(normalized)
  return Number.isFinite(number) ? number : null
}

function normalizeSaleItem(raw) {
  if (!raw || typeof raw !== 'object') return null

  const productName = String(raw.productName || raw.name || raw.product || raw.itemName || '').trim()
  const quantity = parseQuantity(raw.quantity ?? raw.qty ?? raw.amount ?? raw.count)

  if (!productName || quantity === null || quantity <= 0) return null
  return { productName, quantity }
}

function normalizeCustomEposSales(payload) {
  if (!Array.isArray(payload)) return []
  return payload
    .map(normalizeSaleItem)
    .filter(Boolean)
}

function normalizeSquareEposSales(payload) {
  const orders = Array.isArray(payload) ? payload : (payload?.orders || [])
  if (!Array.isArray(orders)) return []

  const sales = []
  for (const order of orders) {
    const lineItems = order?.line_items || order?.lineItems || []
    if (!Array.isArray(lineItems)) continue

    for (const item of lineItems) {
      const productName = String(item.name || item.catalog_object_name || item.item_name || '').trim()
      const quantityValue = item.quantity ?? item.qty ?? item.count ?? item.amount
      const quantity = parseQuantity(
        quantityValue ?? item?.quantity?.amount ?? item?.quantity?.value
      )
      if (!productName || quantity === null || quantity <= 0) continue
      sales.push({ productName, quantity })
    }
  }

  return sales
}

export function normalizeEposSales(vendor, payload) {
  if (vendor === 'square') {
    return normalizeSquareEposSales(payload)
  }
  return normalizeCustomEposSales(payload)
}
