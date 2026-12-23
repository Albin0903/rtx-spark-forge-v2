import test from 'node:test'
import assert from 'node:assert/strict'
import { Inventory } from '../src/inventory.ts'
import { ShopError } from '../src/types.ts'
import type { OrderLine } from '../src/types.ts'

const line = (sku: string, qty: number): OrderLine => ({ sku, qty })

function assertShopError(fn: () => void, code: string): void {
  assert.throws(fn, (error: unknown) => {
    assert.ok(error instanceof ShopError)
    assert.equal(error.code, code)
    return true
  })
}

test('available retourne le stock initial et zéro pour un sku inconnu', () => {
  const inventory = new Inventory({ arabica: 5 })
  assert.equal(inventory.available('arabica', 0), 5)
  assert.equal(inventory.available('inconnu', 0), 0)
})

test('reserve déduit le stock disponible jusqu’à l’expiration', () => {
  const inventory = new Inventory({ arabica: 5 })
  inventory.reserve('r1', [line('arabica', 2)], 1000)
  assert.equal(inventory.available('arabica', 1000), 3)
  assert.equal(inventory.available('arabica', 900999), 3)
  assert.equal(inventory.available('arabica', 901000), 5)
})

test('le ttl par défaut est de 900000 ms et l’expiration est inclusive', () => {
  const inventory = new Inventory({ arabica: 5 })
  inventory.reserve('r1', [line('arabica', 2)], 100)
  assert.equal(inventory.available('arabica', 900099), 3)
  assert.equal(inventory.available('arabica', 900100), 5)
})

test('un ttl personnalisé et une réservation expirée dès le début', () => {
  const inventory = new Inventory({ arabica: 5 })
  inventory.reserve('court', [line('arabica', 2)], 100, 10)
  assert.equal(inventory.available('arabica', 109), 3)
  assert.equal(inventory.available('arabica', 110), 5)

  inventory.reserve('immédiate', [line('arabica', 2)], 200, 0)
  assert.equal(inventory.available('arabica', 200), 5)
  assertShopError(() => inventory.commit('immédiate', 200), 'reservation_not_found')
})

test('deux lignes du même sku s’additionnent pour le contrôle du stock', () => {
  const inventory = new Inventory({ arabica: 5 })
  inventory.reserve('r1', [line('arabica', 2), line('arabica', 3)], 0)
  assert.equal(inventory.available('arabica', 0), 0)

  assertShopError(
    () => inventory.reserve('r2', [line('arabica', 1), line('arabica', 1)], 0),
    'out_of_stock',
  )
  assert.equal(inventory.available('arabica', 0), 0)
})

test('reserve est tout ou rien et ne laisse aucune réservation en cas d’échec', () => {
  const inventory = new Inventory({ arabica: 2, robusta: 1 })
  assertShopError(
    () => inventory.reserve('r1', [line('arabica', 1), line('robusta', 2)], 0),
    'out_of_stock',
  )
  assert.equal(inventory.available('arabica', 0), 2)
  assert.equal(inventory.available('robusta', 0), 1)

  // Le même identifiant peut être réutilisé après un échec.
  inventory.reserve('r1', [line('arabica', 2)], 0)
  assert.equal(inventory.available('arabica', 0), 0)
})

test('un id déjà actif ne peut pas être réservé une seconde fois', () => {
  const inventory = new Inventory({ arabica: 5 })
  inventory.reserve('r1', [line('arabica', 1)], 0)
  assertShopError(() => inventory.reserve('r1', [line('arabica', 1)], 1), 'duplicate_reservation')
  assert.equal(inventory.available('arabica', 1), 4)
})

test('un id expiré peut être réutilisé', () => {
  const inventory = new Inventory({ arabica: 5 })
  inventory.reserve('r1', [line('arabica', 4)], 0, 10)
  inventory.reserve('r1', [line('arabica', 2)], 10, 10)
  assert.equal(inventory.available('arabica', 10), 3)
  assert.equal(inventory.available('arabica', 19), 3)
  assert.equal(inventory.available('arabica', 20), 5)
})

test('release libère le stock et ne fait rien pour un id inconnu', () => {
  const inventory = new Inventory({ arabica: 5 })
  inventory.reserve('r1', [line('arabica', 2)], 0)
  inventory.release('r1')
  assert.equal(inventory.available('arabica', 0), 5)
  assert.doesNotThrow(() => inventory.release('inconnu'))
  assert.equal(inventory.available('arabica', 0), 5)
})

test('commit retire définitivement le stock réservé', () => {
  const inventory = new Inventory({ arabica: 5 })
  inventory.reserve('r1', [line('arabica', 2)], 0)
  inventory.commit('r1', 10)
  assert.equal(inventory.available('arabica', 10), 3)
  assertShopError(() => inventory.commit('r1', 10), 'reservation_not_found')
  assert.equal(inventory.available('arabica', 10), 3)
})

test('commit refuse une réservation inconnue ou expirée', () => {
  const inventory = new Inventory({ arabica: 5 })
  assertShopError(() => inventory.commit('inconnu', 0), 'reservation_not_found')
  inventory.reserve('r1', [line('arabica', 2)], 0, 10)
  assertShopError(() => inventory.commit('r1', 10), 'reservation_not_found')
  assert.equal(inventory.available('arabica', 10), 5)
})

test('les réservations de plusieurs articles et de plusieurs ids sont indépendantes', () => {
  const inventory = new Inventory({ arabica: 5, robusta: 4 })
  inventory.reserve('r1', [line('arabica', 2), line('robusta', 1)], 0)
  inventory.reserve('r2', [line('arabica', 2)], 0)
  assert.equal(inventory.available('arabica', 0), 1)
  assert.equal(inventory.available('robusta', 0), 3)

  inventory.release('r1')
  assert.equal(inventory.available('arabica', 0), 3)
  assert.equal(inventory.available('robusta', 0), 4)
  inventory.commit('r2', 0)
  assert.equal(inventory.available('arabica', 0), 3)
})

test('le tableau des lignes et le stock initial ne sont pas modifiés', () => {
  const stock = { arabica: 5 }
  const lines = [line('arabica', 2)]
  const inventory = new Inventory(stock)
  inventory.reserve('r1', lines, 0)
  assert.deepEqual(stock, { arabica: 5 })
  assert.deepEqual(lines, [{ sku: 'arabica', qty: 2 }])
  inventory.commit('r1', 0)
  assert.deepEqual(stock, { arabica: 5 })
})
