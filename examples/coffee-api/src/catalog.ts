import type { CatalogPage, CatalogQuery, Coffee } from './types.ts'

function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

function pageNumber(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) return 1
  return Math.max(1, Math.floor(value))
}

function itemsPerPage(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) return 12
  return Math.min(50, Math.max(1, Math.floor(value)))
}

export function searchCoffees(coffees: Coffee[], query: CatalogQuery): CatalogPage {
  const text = query.text === undefined ? undefined : normalizeSearchText(query.text)

  const filtered = coffees.filter((coffee) => {
    if (text !== undefined) {
      const searchableFields = [coffee.name, coffee.origin, ...coffee.notes]
      if (!searchableFields.some((field) => normalizeSearchText(field).includes(text))) {
        return false
      }
    }
    if (query.roast !== undefined && coffee.roast !== query.roast) return false
    if (query.maxPrice !== undefined && coffee.priceCents > query.maxPrice) return false
    return true
  })

  let ordered = filtered
  if (query.sort === 'price-asc' || query.sort === 'price-desc') {
    const direction = query.sort === 'price-asc' ? 1 : -1
    ordered = filtered
      .map((coffee, index) => ({ coffee, index }))
      .sort((a, b) => {
        const priceDifference = a.coffee.priceCents - b.coffee.priceCents
        return priceDifference === 0 ? a.index - b.index : priceDifference * direction
      })
      .map(({ coffee }) => coffee)
  } else if (query.sort === 'name') {
    ordered = filtered
      .map((coffee, index) => ({ coffee, index }))
      .sort((a, b) => {
        const nameDifference = a.coffee.name.localeCompare(b.coffee.name, 'fr')
        return nameDifference === 0 ? a.index - b.index : nameDifference
      })
      .map(({ coffee }) => coffee)
  }

  const page = pageNumber(query.page)
  const perPage = itemsPerPage(query.perPage)
  const start = (page - 1) * perPage
  const items = ordered.slice(start, start + perPage)

  return {
    items,
    total: filtered.length,
    page,
    pages: Math.max(1, Math.ceil(filtered.length / perPage)),
  }
}
