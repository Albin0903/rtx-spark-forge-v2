import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ShopError } from '../src/types.ts'
import type { Order, OrderEvent, OrderStatus } from '../src/types.ts'
import { advance, createOrder, nextStatus } from '../src/orders.ts'

function expectShopError(code: string, run: () => unknown): void {
  assert.throws(run, (error: unknown) => {
    assert.ok(error instanceof ShopError)
    assert.equal(error.code, code)
    return true
  })
}

test('nextStatus accepte toutes les transitions prévues', () => {
  const transitions: [OrderStatus, OrderEvent, OrderStatus][] = [
    ['pending', 'pay', 'paid'],
    ['paid', 'prepare', 'preparing'],
    ['preparing', 'ship', 'shipped'],
    ['shipped', 'deliver', 'delivered'],
    ['pending', 'cancel', 'cancelled'],
    ['paid', 'cancel', 'cancelled'],
    ['preparing', 'cancel', 'cancelled'],
    ['shipped', 'refund', 'refunded'],
    ['delivered', 'refund', 'refunded'],
  ]

  for (const [status, event, expected] of transitions) {
    assert.equal(nextStatus(status, event), expected, `${status} + ${event}`)
  }
})

test('nextStatus refuse les transitions invalides et les états terminaux', () => {
  const invalid: [OrderStatus, OrderEvent][] = [
    ['pending', 'prepare'],
    ['paid', 'pay'],
    ['preparing', 'deliver'],
    ['shipped', 'pay'],
    ['delivered', 'cancel'],
    ['cancelled', 'refund'],
    ['refunded', 'prepare'],
  ]

  for (const [status, event] of invalid) {
    expectShopError('bad_transition', () => nextStatus(status, event))
  }
})

test('createOrder initialise une commande pending et conserve toutes les données', () => {
  const lines = [{ sku: 'ETIO-01', qty: 2 }, { sku: 'COLOM-02', qty: 1 }]
  const order = createOrder('CMD-0042', lines, 1850, 1700000000000)

  assert.deepEqual(order, {
    id: 'CMD-0042',
    lines,
    totalCents: 1850,
    status: 'pending',
    history: [{ status: 'pending', at: 1700000000000 }],
  })
  assert.notEqual(order.lines, lines)
  assert.notEqual(order.lines[0], lines[0])
})

test('createOrder refuse une commande sans ligne', () => {
  expectShopError('empty_order', () => createOrder('CMD-0001', [], 0, 123))
})

test('advance renvoie un nouvel ordre et complète l’historique sans modifier l’original', () => {
  const original = createOrder('CMD-0001', [{ sku: 'ETIO-01', qty: 1 }], 900, 1000)
  const originalLines = original.lines
  const originalHistory = original.history
  const paid = advance(original, 'pay', 2000)
  const preparing = advance(paid, 'prepare', 3000)

  assert.notEqual(paid, original)
  assert.notEqual(paid.lines, originalLines)
  assert.notEqual(paid.history, originalHistory)
  assert.deepEqual(original, {
    id: 'CMD-0001',
    lines: [{ sku: 'ETIO-01', qty: 1 }],
    totalCents: 900,
    status: 'pending',
    history: [{ status: 'pending', at: 1000 }],
  })
  assert.deepEqual(paid.history, [
    { status: 'pending', at: 1000 },
    { status: 'paid', at: 2000 },
  ])
  assert.equal(paid.status, 'paid')
  assert.deepEqual(preparing.history, [
    { status: 'pending', at: 1000 },
    { status: 'paid', at: 2000 },
    { status: 'preparing', at: 3000 },
  ])
  assert.equal(preparing.status, 'preparing')
  assert.equal(preparing.totalCents, 900)
})

test('advance conserve les lignes et les informations de commande', () => {
  const order: Order = {
    id: 'CMD-9',
    lines: [{ sku: 'A', qty: 3 }],
    totalCents: 4500,
    status: 'shipped',
    history: [{ status: 'pending', at: 1 }],
  }
  const delivered = advance(order, 'deliver', 99)

  assert.deepEqual(delivered.lines, order.lines)
  assert.equal(delivered.id, order.id)
  assert.equal(delivered.totalCents, order.totalCents)
  assert.deepEqual(delivered.history.at(-1), { status: 'delivered', at: 99 })
  assert.equal(order.status, 'shipped')
  assert.equal(order.history.length, 1)
})

test('advance propage bad_transition sans retourner de commande partielle', () => {
  const order = createOrder('CMD-0002', [{ sku: 'A', qty: 1 }], 100, 10)

  expectShopError('bad_transition', () => advance(order, 'deliver', 20))
  assert.equal(order.status, 'pending')
  assert.equal(order.history.length, 1)
})
