export const PRODUCT_CATEGORIES = [
  { value: 'beer', label: 'Beer', icon: '🍺' },
  { value: 'wine', label: 'Wine', icon: '🍷' },
  { value: 'spirits', label: 'Spirits', icon: '🥃' },
  { value: 'soft-drinks', label: 'Soft Drinks', icon: '🥤' },
  { value: 'food', label: 'Food', icon: '🍽️' },
  { value: 'cleaning', label: 'Cleaning', icon: '🧼' },
  { value: 'other', label: 'Other', icon: '📦' },
]

export function getCategoryMeta(value) {
  return PRODUCT_CATEGORIES.find((category) => category.value === value) || PRODUCT_CATEGORIES.at(-1)
}
