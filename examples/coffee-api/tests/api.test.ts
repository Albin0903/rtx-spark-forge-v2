import test from 'node:test'
import assert from 'node:assert/strict'
import { createApi } from '../src/api.ts'
import type { Coffee, Promo } from '../src/types.ts'

const coffees: Coffee[] = [
  {
    sku: 'arabica',
    name: 'Arabica',
    origin: 'Brésil',
    notes: ['chocolat', 'noix'],
    roast: 'medium',
    priceCents: 1000,
    weightGrams: 250,
  },
  {
    sku: 'robusta',
    name: 'Robusta',
    origin: 'Viêt Nam',
    notes: ['boisé'],
    roast: 'dark',
    priceCents: 800,
    weightGrams: 500,
  },
]

const promos: Promo[] = [
  { code: 'SAVE10', kind: 'percent', value: 10, stackable: true },
]

function apiWith(stock: Record<string, number> = { arabica: 5, robusta: 5 }) {
  let now = 1_700_000_000_000
  const router = createApi({
    coffees,
    promos,
    stock,
    now: () => now,
  })
  return {
    router,
    advanceTime(ms: number) {
      now += ms
    },
  }
}

function bodyOf(response: { body: unknown }): any {
  return response.body
}

test('quote applique une remise et calcule la livraison sur le net', async () => {
  const { router } = apiWith()
  const response = await router.handle({
    method: 'POST',
    path: '/quote',
    body: {
      lines: [{ sku: 'arabica', qty: 2 }],
      country: 'FR',
      codes: [' save10 '],
    },
  })

  assert.equal(response.status, 200)
  const quote = bodyOf(response)
  assert.equal(quote.subtotal, 2000)
  assert.equal(quote.discount, 200)
  assert.equal(quote.shipping, 490)
  assert.equal(quote.total, 2290)
  assert.equal(quote.vat, 119)
  assert.deepEqual(quote.promos.applied, ['SAVE10'])
})

test('commande, paiement et consultation du stock', async () => {
  const { router } = apiWith()
  const created = await router.handle({
    method: 'POST',
    path: '/orders',
    body: { lines: [{ sku: 'arabica', qty: 2 }], country: 'FR' },
  })
  assert.equal(created.status, 201)
  const order = bodyOf(created)
  assert.equal(order.id, 'CMD-0001')
  assert.equal(order.status, 'pending')
  assert.equal(order.totalCents, 2490)

  const reserved = await router.handle({ method: 'GET', path: '/coffees/arabica' })
  assert.equal(bodyOf(reserved).available, 3)

  const paid = await router.handle({
    method: 'POST',
    path: '/orders/CMD-0001/events',
    body: { event: 'pay' },
  })
  assert.equal(paid.status, 200)
  assert.equal(bodyOf(paid).status, 'paid')
  assert.equal(bodyOf(paid).history.length, 2)

  const fetched = await router.handle({ method: 'GET', path: '/orders/CMD-0001' })
  assert.equal(fetched.status, 200)
  assert.equal(bodyOf(fetched).status, 'paid')
})

test('annulation libère la réservation', async () => {
  const { router } = apiWith()
  await router.handle({
    method: 'POST',
    path: '/orders',
    body: { lines: [{ sku: 'arabica', qty: 1 }], country: 'FR' },
  })
  const cancelled = await router.handle({
    method: 'POST',
    path: '/orders/CMD-0001/events',
    body: { event: 'cancel' },
  })
  assert.equal(cancelled.status, 200)
  assert.equal(bodyOf(cancelled).status, 'cancelled')
  const coffee = await router.handle({ method: 'GET', path: '/coffees/arabica' })
  assert.equal(bodyOf(coffee).available, 5)
})

test('stock épuisé refuse la commande sans consommer de numéro', async () => {
  const { router } = apiWith({ arabica: 1 })
  const first = await router.handle({
    method: 'POST',
    path: '/orders',
    body: { lines: [{ sku: 'arabica', qty: 1 }], country: 'FR' },
  })
  assert.equal(first.status, 201)

  const refused = await router.handle({
    method: 'POST',
    path: '/orders',
    body: { lines: [{ sku: 'arabica', qty: 1 }], country: 'FR' },
  })
  assert.equal(refused.status, 400)
  assert.equal(bodyOf(refused).error, 'out_of_stock')

  await router.handle({
    method: 'POST',
    path: '/orders/CMD-0001/events',
    body: { event: 'cancel' },
  })
  const second = await router.handle({
    method: 'POST',
    path: '/orders',
    body: { lines: [{ sku: 'arabica', qty: 1 }], country: 'FR' },
  })
  assert.equal(second.status, 201)
  assert.equal(bodyOf(second).id, 'CMD-0002')
})

test('routes inconnues renvoient 404 not_found', async () => {
  const { router } = apiWith()
  const coffee = await router.handle({ method: 'GET', path: '/coffees/inconnu' })
  assert.equal(coffee.status, 404)
  assert.equal(bodyOf(coffee).error, 'not_found')
  const order = await router.handle({ method: 'GET', path: '/orders/inconnu' })
  assert.equal(order.status, 404)
  assert.equal(bodyOf(order).error, 'not_found')
})

test('ligne vide et quantité invalide sont refusées', async () => {
  const { router } = apiWith()
  const empty = await router.handle({
    method: 'POST',
    path: '/quote',
    body: { lines: [], country: 'FR' },
  })
  assert.equal(empty.status, 400)
  assert.equal(bodyOf(empty).error, 'empty_order')
  const badQty = await router.handle({
    method: 'POST',
    path: '/quote',
    body: { lines: [{ sku: 'arabica', qty: 0 }], country: 'FR' },
  })
  assert.equal(badQty.status, 400)
  assert.equal(bodyOf(badQty).error, 'bad_quantity')
})
