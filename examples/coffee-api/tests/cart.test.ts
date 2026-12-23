import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addLine, setQty, subtotal } from '../src/cart.ts'
import type { Coffee, OrderLine } from '../src/types.ts'

const coffees: Coffee[] = [
  { sku: 'espresso', name: 'Espresso', origin: 'BR', notes: ['cacao'], roast: 'dark', priceCents: 1250, weightGrams: 250 },
  { sku: 'filter', name: 'Filtre', origin: 'ET', notes: ['fruits'], roast: 'light', priceCents: 980, weightGrams: 500 },
]

function errorCode(fn: () => unknown, code: string): void {
  assert.throws(fn, (error: unknown) => {
    assert.equal((error as { code?: string }).code, code)
    return true
  })
}

test('addLine ajoute un produit sans modifier le panier initial', () => {
  const cart: OrderLine[] = [{ sku: 'espresso', qty: 2 }]
  const result = addLine(cart, 'filter', 3)

  assert.deepEqual(result, [{ sku: 'espresso', qty: 2 }, { sku: 'filter', qty: 3 }])
  assert.deepEqual(cart, [{ sku: 'espresso', qty: 2 }])
  assert.notEqual(result, cart)
})

test('addLine fusionne les quantités d’un même sku et plafonne à 20', () => {
  const cart: OrderLine[] = [{ sku: 'espresso', qty: 18 }, { sku: 'filter', qty: 2 }]
  const result = addLine(cart, 'espresso', 5)

  assert.deepEqual(result, [{ sku: 'espresso', qty: 20 }, { sku: 'filter', qty: 2 }])
  assert.deepEqual(cart, [{ sku: 'espresso', qty: 18 }, { sku: 'filter', qty: 2 }])
  assert.equal(addLine([], 'filter', 25)[0]?.qty, 20)
  assert.equal(addLine([{ sku: 'filter', qty: 19 }], 'filter', 1)[0]?.qty, 20)
})

test('addLine rejette les quantités nulles, négatives ou non entières', () => {
  for (const qty of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    errorCode(() => addLine([], 'espresso', qty), 'bad_quantity')
  }
})

test('setQty modifie la quantité sans modifier le panier initial', () => {
  const cart: OrderLine[] = [{ sku: 'espresso', qty: 2 }, { sku: 'filter', qty: 1 }]
  const result = setQty(cart, 'espresso', 7)

  assert.deepEqual(result, [{ sku: 'espresso', qty: 7 }, { sku: 'filter', qty: 1 }])
  assert.deepEqual(cart, [{ sku: 'espresso', qty: 2 }, { sku: 'filter', qty: 1 }])
  assert.notEqual(result, cart)
})

test('setQty plafonne à 20 et retire la ligne quand la quantité est zéro', () => {
  const cart: OrderLine[] = [{ sku: 'espresso', qty: 2 }, { sku: 'filter', qty: 1 }]

  assert.deepEqual(setQty(cart, 'espresso', 25), [{ sku: 'espresso', qty: 20 }, { sku: 'filter', qty: 1 }])
  assert.deepEqual(setQty(cart, 'espresso', 0), [{ sku: 'filter', qty: 1 }])
  assert.deepEqual(cart, [{ sku: 'espresso', qty: 2 }, { sku: 'filter', qty: 1 }])
})

test('setQty rejette une ligne absente et les quantités invalides', () => {
  const cart: OrderLine[] = [{ sku: 'espresso', qty: 2 }]

  errorCode(() => setQty(cart, 'filter', 1), 'not_in_cart')
  for (const qty of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    errorCode(() => setQty(cart, 'espresso', qty), 'bad_quantity')
  }
})

test('subtotal additionne le prix de chaque ligne', () => {
  assert.equal(subtotal([{ sku: 'espresso', qty: 2 }, { sku: 'filter', qty: 3 }], coffees), 5440)
  assert.equal(subtotal([], coffees), 0)
})

test('subtotal signale un sku inconnu sans modifier les entrées', () => {
  const cart: OrderLine[] = [{ sku: 'espresso', qty: 1 }, { sku: 'mystery', qty: 2 }]
  const original = structuredClone(cart)

  errorCode(() => subtotal(cart, coffees), 'unknown_sku')
  assert.deepEqual(cart, original)
  assert.equal(coffees.length, 2)
})
