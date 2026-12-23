import test from 'node:test'
import assert from 'node:assert/strict'
import { formatEuro, parseEuro, splitCents, vatIncluded } from '../src/money.ts'
import { ShopError } from '../src/types.ts'

function hasCode(error: unknown, code: string): boolean {
  return error instanceof ShopError && error.code === code
}

test('formatEuro formate les centimes, les milliers et les signes', () => {
  assert.equal(formatEuro(123450), '1 234,50 €')
  assert.equal(formatEuro(0), '0,00 €')
  assert.equal(formatEuro(5), '0,05 €')
  assert.equal(formatEuro(100), '1,00 €')
  assert.equal(formatEuro(100000), '1 000,00 €')
  assert.equal(formatEuro(123456789), '1 234 567,89 €')
  assert.equal(formatEuro(-123450), '-1 234,50 €')
  assert.equal(formatEuro(-5), '-0,05 €')
})

test('parseEuro accepte les décimales et les séparateurs de milliers', () => {
  assert.equal(parseEuro('12,5'), 1250)
  assert.equal(parseEuro('12,50'), 1250)
  assert.equal(parseEuro('12.50 €'), 1250)
  assert.equal(parseEuro('1 234,50 €'), 123450)
  assert.equal(parseEuro('12'), 1200)
  assert.equal(parseEuro(' 12,5 € '), 1250)
  assert.equal(parseEuro('-12,50'), -1250)
})

test('parseEuro refuse les montants invalides avec bad_amount', () => {
  for (const text of ['', '   ', 'abc', '12,345', '12.345', '12,5,6', '1 23,45', '€', '12 € xyz']) {
    assert.throws(() => parseEuro(text), (error: unknown) => hasCode(error, 'bad_amount'), text)
  }
})

test('vatIncluded calcule et arrondit la TVA incluse', () => {
  assert.equal(vatIncluded(10550, 0.055), 550)
  assert.equal(vatIncluded(1000, 0), 0)
  assert.equal(vatIncluded(101, 0.055), 5)
  assert.equal(vatIncluded(105, 0.05), 5)
})

test('splitCents distribue exactement au prorata avec plus grand reste', () => {
  assert.deepEqual(splitCents(100, [1, 1, 1]), [34, 33, 33])
  assert.deepEqual(splitCents(100, [1, 2, 3]), [17, 33, 50])
  assert.deepEqual(splitCents(2, [1, 1, 1]), [1, 1, 0])
  assert.deepEqual(splitCents(10, [2, 2]), [5, 5])
  assert.deepEqual(splitCents(0, [1, 2]), [0, 0])
  assert.deepEqual(splitCents(100, []), [])
})

test('splitCents met tout sur le premier élément si les poids sont nuls', () => {
  assert.deepEqual(splitCents(123, [0, 0, 0]), [123, 0, 0])
  assert.deepEqual(splitCents(123, [0]), [123])
})
