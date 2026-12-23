import test from 'node:test'
import assert from 'node:assert/strict'
import { shippingCost } from '../src/shipping.ts'
import { ShopError } from '../src/types.ts'

function assertShopError(operation: () => number, code: string): void {
  assert.throws(operation, (error: unknown) => {
    assert.ok(error instanceof ShopError)
    assert.equal(error.code, code)
    return true
  })
}

test('France : tarifs par poids et bornes incluses', () => {
  assert.equal(shippingCost('FR', 1, 0), 490)
  assert.equal(shippingCost('FR', 500, 0), 490)
  assert.equal(shippingCost('FR', 501, 0), 690)
  assert.equal(shippingCost('FR', 2000, 0), 690)
  assert.equal(shippingCost('FR', 2001, 0), 990)
})

test('France : livraison offerte dès 4500 centimes, quelle que soit la tranche de poids', () => {
  assert.equal(shippingCost('FR', 500, 4499), 490)
  assert.equal(shippingCost('FR', 500, 4500), 0)
  assert.equal(shippingCost('FR', 2001, 4500), 0)
  assert.equal(shippingCost('FR', 5000, 10000), 0)
})

test('Pays européens : tarifs et bornage à 2000 g', () => {
  for (const country of ['BE', 'LU', 'DE', 'ES', 'IT']) {
    assert.equal(shippingCost(country, 1, 0), 990)
    assert.equal(shippingCost(country, 2000, 0), 990)
    assert.equal(shippingCost(country, 2001, 0), 1490)
  }
})

test('Pays européens : livraison offerte dès 9000 centimes pour tous les poids', () => {
  for (const country of ['BE', 'LU', 'DE', 'ES', 'IT']) {
    assert.equal(shippingCost(country, 2000, 8999), 990)
    assert.equal(shippingCost(country, 2001, 8999), 1490)
    assert.equal(shippingCost(country, 2000, 9000), 0)
    assert.equal(shippingCost(country, 2001, 9000), 0)
    assert.equal(shippingCost(country, 5000, 12000), 0)
  }
})

test('Pays en minuscules ou dans n’importe quelle casse', () => {
  assert.equal(shippingCost('fr', 500, 0), 490)
  assert.equal(shippingCost('Fr', 500, 4500), 0)
  assert.equal(shippingCost('be', 2000, 0), 990)
  assert.equal(shippingCost('lu', 2001, 9000), 0)
  assert.equal(shippingCost('de', 2000, 0), 990)
  assert.equal(shippingCost('es', 2001, 0), 1490)
  assert.equal(shippingCost('it', 2000, 9000), 0)
})

test('Suisse : jamais offerte et toujours majorée de 500 centimes', () => {
  assert.equal(shippingCost('CH', 500, 0), 1490)
  assert.equal(shippingCost('CH', 2000, 0), 1490)
  assert.equal(shippingCost('CH', 2001, 0), 1990)
  assert.equal(shippingCost('CH', 2000, 9000), 1490)
  assert.equal(shippingCost('CH', 2001, 100000), 1990)
  assert.equal(shippingCost('ch', 2000, 100000), 1490)
})

test('Poids invalides', () => {
  for (const weight of [0, -1, -500, Number.NaN, Number.POSITIVE_INFINITY]) {
    assertShopError(() => shippingCost('FR', weight, 0), 'bad_weight')
    assertShopError(() => shippingCost('BE', weight, 0), 'bad_weight')
  }
})

test('Pays non desservis, y compris une casse inconnue', () => {
  for (const country of ['GB', 'US', 'XX', '']) {
    assertShopError(() => shippingCost(country, 500, 0), 'country_not_served')
  }
})
