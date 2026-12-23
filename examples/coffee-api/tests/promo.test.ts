import test from 'node:test'
import assert from 'node:assert/strict'
import { applyPromos } from '../src/promo.ts'
import type { Promo } from '../src/types.ts'

const percent = (code: string, value: number, extra: Partial<Promo> = {}): Promo => ({
  code,
  kind: 'percent',
  value,
  stackable: true,
  ...extra,
})

const fixed = (code: string, value: number, extra: Partial<Promo> = {}): Promo => ({
  code,
  kind: 'fixed',
  value,
  stackable: true,
  ...extra,
})

const shipping = (code: string, extra: Partial<Promo> = {}): Promo => ({
  code,
  kind: 'free_shipping',
  value: 0,
  stackable: true,
  ...extra,
})

test('normalise les codes, ignore les doublons et conserve le code saisi dans rejected', () => {
  const promos = [percent('WELCOME', 10)]
  const result = applyPromos(1000, [' welcome ', 'WELCOME', ' missing ', 'MISSING'], promos, 0)
  assert.deepEqual(result, {
    discountCents: 100,
    freeShipping: false,
    applied: ['WELCOME'],
    rejected: [{ code: ' missing ', reason: 'unknown' }],
  })
})

test('calcule les pourcentages sur le sous-total initial et les arrondit au centime', () => {
  const result = applyPromos(1001, ['A', 'B'], [percent('A', 5), percent('B', 5)], 0)
  assert.equal(result.discountCents, 100)
  assert.deepEqual(result.applied, ['A', 'B'])

  const rounded = applyPromos(101, ['A'], [percent('A', 50)], 0)
  assert.equal(rounded.discountCents, 51)
})

test('additionne les montants fixes et la remise ne dépasse jamais le sous-total', () => {
  const result = applyPromos(1000, ['A', 'B'], [fixed('A', 700), fixed('B', 700)], 0)
  assert.equal(result.discountCents, 1000)
  assert.deepEqual(result.applied, ['A', 'B'])
  assert.equal(applyPromos(10, ['A'], [fixed('A', 20)], 0).discountCents, 10)
})

test('active la livraison offerte sans modifier la remise', () => {
  const result = applyPromos(5000, ['SHIP', 'A'], [shipping('SHIP'), percent('A', 10)], 0)
  assert.equal(result.freeShipping, true)
  assert.equal(result.discountCents, 500)
  assert.deepEqual(result.applied, ['SHIP', 'A'])
})

test('refuse un code inconnu sans l’appliquer', () => {
  const result = applyPromos(1000, ['NOPE'], [], 0)
  assert.deepEqual(result, {
    discountCents: 0,
    freeShipping: false,
    applied: [],
    rejected: [{ code: 'NOPE', reason: 'unknown' }],
  })
})

test('un code est expiré à sa date de fin, y compris à l’égalité', () => {
  const promos = [percent('OLD', 10, { expiresAt: 500 })]
  assert.deepEqual(applyPromos(1000, ['OLD'], promos, 499).applied, ['OLD'])
  const expired = applyPromos(1000, ['OLD'], promos, 500)
  assert.deepEqual(expired.applied, [])
  assert.deepEqual(expired.rejected, [{ code: 'OLD', reason: 'expired' }])
})

test('respecte le sous-total minimum et accepte l’égalité', () => {
  const promos = [percent('MIN', 10, { minTotal: 1000 })]
  assert.deepEqual(applyPromos(999, ['MIN'], promos, 0).rejected, [
    { code: 'MIN', reason: 'min_total' },
  ])
  assert.deepEqual(applyPromos(1000, ['MIN'], promos, 0).applied, ['MIN'])
})

test('un code non stackable refuse les codes acceptés précédemment', () => {
  const promos = [percent('A', 10), percent('ONLY', 20, { stackable: false })]
  const result = applyPromos(1000, ['A', 'ONLY'], promos, 0)
  assert.deepEqual(result.applied, ['A'])
  assert.deepEqual(result.rejected, [{ code: 'ONLY', reason: 'not_stackable' }])
  assert.equal(result.discountCents, 100)
})

test('un code non stackable accepté refuse ensuite tout autre code', () => {
  const promos = [
    percent('ONLY', 10, { stackable: false }),
    percent('LATER', 10),
    percent('OTHER', 10, { stackable: false }),
    fixed('UNKNOWN-CHECK', 10, { expiresAt: 0 }),
  ]
  const result = applyPromos(1000, ['ONLY', 'LATER', 'OTHER', 'NOPE'], promos, 0)
  assert.deepEqual(result.applied, ['ONLY'])
  assert.deepEqual(result.rejected, [
    { code: 'LATER', reason: 'not_stackable' },
    { code: 'OTHER', reason: 'not_stackable' },
    { code: 'NOPE', reason: 'not_stackable' },
  ])
  assert.equal(result.discountCents, 100)
})

test('un code non stackable refusé n’empêche pas un code suivant d’être accepté', () => {
  const promos = [
    percent('BLOCKED', 10, { stackable: false, minTotal: 2000 }),
    percent('FIRST', 10),
    percent('SECOND', 10, { stackable: false }),
  ]
  const result = applyPromos(1000, ['BLOCKED', 'FIRST'], promos, 0)
  assert.deepEqual(result.applied, ['FIRST'])
  assert.deepEqual(result.rejected, [{ code: 'BLOCKED', reason: 'min_total' }])
  assert.equal(result.discountCents, 100)

  const second = applyPromos(1000, ['FIRST', 'SECOND'], promos, 0)
  assert.deepEqual(second.applied, ['FIRST'])
  assert.deepEqual(second.rejected, [{ code: 'SECOND', reason: 'not_stackable' }])
})

test('les codes non stackable refusés ne bloquent pas leur propre nouvelle occurrence ignorée', () => {
  const promos = [percent('ONLY', 10, { stackable: false }), percent('A', 10)]
  const result = applyPromos(1000, ['A', 'ONLY', 'only', 'A'], promos, 0)
  assert.deepEqual(result.applied, ['A'])
  assert.equal(result.rejected.length, 1)
  assert.equal(result.rejected[0]?.code, 'ONLY')
})

test('aucun code ne donne un résultat neutre', () => {
  assert.deepEqual(applyPromos(1234, [], [], 999), {
    discountCents: 0,
    freeShipping: false,
    applied: [],
    rejected: [],
  })
})
