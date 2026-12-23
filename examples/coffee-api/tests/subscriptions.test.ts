import test from 'node:test'
import assert from 'node:assert/strict'
import { nextDeliveries, skipDelivery } from '../src/subscriptions.ts'
import { ShopError } from '../src/types.ts'

function assertShopError(code: string, run: () => unknown): void {
  assert.throws(run, (error: unknown) => {
    assert.ok(error instanceof ShopError)
    assert.equal(error.code, code)
    return true
  })
}

test('nextDeliveries returns start first and weekly dates in UTC', () => {
  assert.deepEqual(nextDeliveries('2027-01-01', 'week', 3), [
    '2027-01-01',
    '2027-01-08',
    '2027-01-15',
  ])
  assert.deepEqual(nextDeliveries('2027-12-25', 'week', 3), [
    '2027-12-25',
    '2028-01-01',
    '2028-01-08',
  ])
})

test('two-week deliveries cross month and leap-day boundaries', () => {
  assert.deepEqual(nextDeliveries('2028-02-20', 'two-weeks', 3), [
    '2028-02-20',
    '2028-03-05',
    '2028-03-19',
  ])
  assert.deepEqual(nextDeliveries('2027-02-20', 'two-weeks', 2), [
    '2027-02-20',
    '2027-03-06',
  ])
})

test('monthly deliveries retain the original day after shorter months', () => {
  assert.deepEqual(nextDeliveries('2027-01-31', 'month', 4), [
    '2027-01-31',
    '2027-02-28',
    '2027-03-31',
    '2027-04-30',
  ])
})

test('monthly deliveries handle leap years and century rules', () => {
  assert.deepEqual(nextDeliveries('2028-01-31', 'month', 3), [
    '2028-01-31',
    '2028-02-29',
    '2028-03-31',
  ])
  assert.deepEqual(nextDeliveries('2000-01-31', 'month', 2), [
    '2000-01-31',
    '2000-02-29',
  ])
  assert.deepEqual(nextDeliveries('2100-01-31', 'month', 2), [
    '2100-01-31',
    '2100-02-28',
  ])
})

test('monthly delivery count can span several years', () => {
  assert.deepEqual(nextDeliveries('2027-11-30', 'month', 4), [
    '2027-11-30',
    '2027-12-30',
    '2028-01-30',
    '2028-02-29',
  ])
  assert.deepEqual(nextDeliveries('2027-12-31', 'month', 3), [
    '2027-12-31',
    '2028-01-31',
    '2028-02-29',
  ])
})

test('the first and last allowed delivery counts are accepted', () => {
  assert.equal(nextDeliveries('2027-01-01', 'week', 1).length, 1)
  const deliveries = nextDeliveries('2027-01-01', 'week', 52)
  assert.equal(deliveries.length, 52)
  assert.equal(deliveries[0], '2027-01-01')
  assert.equal(deliveries[51], '2027-12-24')
})

test('invalid and non-ISO dates are rejected', () => {
  const invalidDates = [
    '2027-02-30',
    '2027-02-29',
    '2027-13-01',
    '2027-00-10',
    '2027-01-00',
    '2027-01-32',
    '2027-1-01',
    '2027-01-1',
    '27-01-01',
    '2027/01/01',
    '2027-01-01T00:00:00Z',
    '',
  ]
  for (const date of invalidDates) {
    assertShopError('bad_date', () => nextDeliveries(date, 'week', 1))
  }
})

test('a valid leap-day start is accepted', () => {
  assert.deepEqual(nextDeliveries('2028-02-29', 'month', 2), [
    '2028-02-29',
    '2028-03-29',
  ])
})

test('delivery counts outside 1–52 and non-integer counts are rejected', () => {
  for (const count of [0, -1, 53, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    assertShopError('bad_count', () => nextDeliveries('2027-01-01', 'week', count))
  }
})

test('date validation happens before count validation', () => {
  assertShopError('bad_date', () => nextDeliveries('2027-02-30', 'week', 0))
})

test('skipDelivery removes only the requested date without mutating input', () => {
  const dates = ['2027-01-01', '2027-01-08', '2027-01-15']
  const result = skipDelivery(dates, '2027-01-08')
  assert.deepEqual(result, ['2027-01-01', '2027-01-15'])
  assert.deepEqual(dates, ['2027-01-01', '2027-01-08', '2027-01-15'])
  assert.notEqual(result, dates)
})

test('skipDelivery supports first, last, and single remaining dates', () => {
  assert.deepEqual(skipDelivery(['2027-01-01', '2027-01-08'], '2027-01-01'), ['2027-01-08'])
  assert.deepEqual(skipDelivery(['2027-01-01', '2027-01-08'], '2027-01-08'), ['2027-01-01'])
  assert.deepEqual(skipDelivery(['2027-01-01'], '2027-01-01'), [])
})

test('skipDelivery removes only the first exact match', () => {
  assert.deepEqual(
    skipDelivery(['2027-01-01', '2027-01-08', '2027-01-08'], '2027-01-08'),
    ['2027-01-01', '2027-01-08'],
  )
})

test('skipping an unscheduled date raises not_scheduled without changing input', () => {
  const dates = ['2027-01-01', '2027-01-15']
  assertShopError('not_scheduled', () => skipDelivery(dates, '2027-01-08'))
  assert.deepEqual(dates, ['2027-01-01', '2027-01-15'])
})
