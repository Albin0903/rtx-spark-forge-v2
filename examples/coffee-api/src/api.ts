import type {
  ApiRequest,
  ApiResponse,
  CatalogPage,
  CatalogQuery,
  Coffee,
  Order,
  OrderEvent,
  OrderLine,
  Promo,
  Quote,
  Roast,
} from './types.ts'
import { ShopError } from './types.ts'
import { searchCoffees } from './catalog.ts'
import { Inventory } from './inventory.ts'
import { addLine, subtotal } from './cart.ts'
import { applyPromos } from './promo.ts'
import { shippingCost } from './shipping.ts'
import { createOrder, advance } from './orders.ts'
import { vatIncluded } from './money.ts'
import { Router } from './router.ts'

interface QuoteInput {
  lines?: unknown
  country?: unknown
  codes?: unknown
}

interface PreparedQuote {
  quote: Quote
  lines: OrderLine[]
  weightGrams: number
}

function requestBody(req: ApiRequest): Record<string, unknown> {
  if (req.body === null || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return {}
  }
  return req.body as Record<string, unknown>
}

function normalizedLines(value: unknown): OrderLine[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new ShopError('empty_order', 'La commande est vide')
  }

  let lines: OrderLine[] = []
  for (const entry of value) {
    if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new ShopError('bad_quantity', 'Quantité invalide')
    }
    const line = entry as Record<string, unknown>
    if (typeof line.sku !== 'string') {
      throw new ShopError('unknown_sku', 'SKU inconnu')
    }
    if (typeof line.qty !== 'number') {
      throw new ShopError('bad_quantity', 'Quantité invalide')
    }
    lines = addLine(lines, line.sku, line.qty)
  }
  return lines
}

function stringArray(value: unknown): string[] {
  if (value === undefined) return []
  if (!Array.isArray(value)) {
    throw new ShopError('bad_promos', 'Codes promo invalides')
  }
  return value.map((code) => {
    if (typeof code !== 'string') {
      throw new ShopError('bad_promos', 'Codes promo invalides')
    }
    return code
  })
}

function buildQuote(
  req: ApiRequest,
  coffees: Coffee[],
  promos: Promo[],
  now: number,
): PreparedQuote {
  const body = requestBody(req) as QuoteInput
  const lines = normalizedLines(body.lines)
  const subtotalCents = subtotal(lines, coffees)
  const discountResult = applyPromos(
    subtotalCents,
    stringArray(body.codes),
    promos,
    now,
  )
  const afterDiscount = subtotalCents - discountResult.discountCents
  const weightGrams = lines.reduce((total, line) => {
    const coffee = coffees.find((item) => item.sku === line.sku)
    if (!coffee) throw new ShopError('unknown_sku', 'SKU inconnu')
    return total + coffee.weightGrams * line.qty
  }, 0)
  const country = typeof body.country === 'string' ? body.country : 'FR'
  const shipping = discountResult.freeShipping
    ? 0
    : shippingCost(country, weightGrams, afterDiscount)
  const total = afterDiscount + shipping

  return {
    lines,
    weightGrams,
    quote: {
      subtotal: subtotalCents,
      discount: discountResult.discountCents,
      shipping,
      total,
      vat: vatIncluded(total, 0.055),
      promos: discountResult,
    },
  }
}

function catalogQuery(query: Record<string, string> | undefined): CatalogQuery {
  if (!query) return {}
  const result: CatalogQuery = {}
  if (query.text !== undefined) result.text = query.text
  if (query.roast !== undefined) result.roast = query.roast as Roast
  if (query.maxPrice !== undefined) result.maxPrice = Number(query.maxPrice)
  if (query.sort !== undefined) {
    result.sort = query.sort as CatalogQuery['sort']
  }
  if (query.page !== undefined) result.page = Number(query.page)
  if (query.perPage !== undefined) result.perPage = Number(query.perPage)
  return result
}

function notFound(): never {
  throw new ShopError('not_found', 'Ressource introuvable')
}

export function createApi(deps: {
  coffees: Coffee[]
  promos: Promo[]
  stock: Record<string, number>
  now: () => number
}): Router {
  const router = new Router()
  const inventory = new Inventory({ ...deps.stock })
  const orders = new Map<string, Order>()
  let nextOrderNumber = 1

  router.add('GET', '/coffees', (req) => {
    const page: CatalogPage = searchCoffees(deps.coffees, catalogQuery(req.query))
    return { status: 200, body: page }
  })

  router.add('GET', '/coffees/:sku', (req) => {
    const sku = req.params?.sku
    const coffee = deps.coffees.find((item) => item.sku === sku)
    if (!coffee) return notFound()
    return {
      status: 200,
      body: { ...coffee, available: inventory.available(coffee.sku, deps.now()) },
    }
  })

  router.add('POST', '/quote', (req) => {
    const prepared = buildQuote(req, deps.coffees, deps.promos, deps.now())
    return { status: 200, body: prepared.quote }
  })

  router.add('POST', '/orders', (req) => {
    const prepared = buildQuote(req, deps.coffees, deps.promos, deps.now())
    let order: Order | undefined
    let sequence = nextOrderNumber
    let reserved = false

    while (!reserved) {
      const id = `CMD-${String(sequence).padStart(4, '0')}`
      try {
        inventory.reserve(id, prepared.lines, deps.now())
        order = createOrder(id, prepared.lines, prepared.quote.total, deps.now())
        reserved = true
      } catch (error) {
        if (error instanceof ShopError && error.code === 'duplicate_reservation') {
          sequence += 1
          continue
        }
        throw error
      }
    }

    if (!order) throw new Error('order creation failed')
    nextOrderNumber = sequence + 1
    orders.set(order.id, order)
    return { status: 201, body: order }
  })

  router.add('GET', '/orders/:id', (req) => {
    const order = orders.get(req.params?.id ?? '')
    if (!order) return notFound()
    return { status: 200, body: order }
  })

  router.add('POST', '/orders/:id/events', async (req) => {
    const id = req.params?.id ?? ''
    const order = orders.get(id)
    if (!order) return notFound()
    const body = requestBody(req)
    const event = body.event as OrderEvent
    const previousStatus = order.status
    const updated = advance(order, event, deps.now())

    if (event === 'pay') inventory.commit(id, deps.now())
    if (event === 'cancel' && previousStatus === 'pending') inventory.release(id)
    orders.set(id, updated)
    return { status: 200, body: updated }
  })

  return router
}
