import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Router } from '../src/router.ts'
import { ShopError } from '../src/types.ts'
import type { ApiRequest } from '../src/types.ts'

function request(path: string, method = 'GET', extra: Partial<ApiRequest> = {}): ApiRequest {
  return { method, path, ...extra }
}

test('add is chainable and route parameters are decoded', async () => {
  const router = new Router()
  const returned = router.add('GET', '/coffees/:sku/:origin', (req) => ({
    status: 200,
    body: { sku: req.params?.sku, origin: req.params?.origin },
  }))
  assert.equal(returned, router)

  const response = await router.handle(request('/coffees/caf%C3%A9/TX%2F01'))
  assert.deepEqual(response, { status: 200, body: { sku: 'café', origin: 'TX/01' } })

  const multi = new Router().add('GET', '/:origin/:sku', (req) => ({
    status: 200,
    body: req.params,
  }))
  assert.deepEqual(await multi.handle(request('/FR/caf%C3%A9')), {
    status: 200,
    body: { origin: 'FR', sku: 'café' },
  })
})

test('a fixed route wins over a parameter route regardless of registration order', async () => {
  const router = new Router()
  router.add('GET', '/coffees/:sku', () => ({ status: 200, body: { route: 'parameter' } }))
  router.add('GET', '/coffees/special', () => ({ status: 200, body: { route: 'fixed' } }))

  assert.deepEqual(await router.handle(request('/coffees/special')), {
    status: 200,
    body: { route: 'fixed' },
  })
  assert.deepEqual(await router.handle(request('/coffees/other')), {
    status: 200,
    body: { route: 'parameter' },
  })
})

test('final slash is ignored for request and registered paths', async () => {
  const router = new Router()
  router.add('GET', '/coffees/:sku/', (req) => ({ status: 200, body: req.params }))
  assert.deepEqual(await router.handle(request('/coffees/TX-01/')), {
    status: 200,
    body: { sku: 'TX-01' },
  })
})

test('unknown paths return 404 and known paths with another method return 405', async () => {
  const router = new Router().add('GET', '/coffees/:sku', () => ({ status: 200, body: {} }))
  assert.deepEqual(await router.handle(request('/missing')), {
    status: 404,
    body: { error: 'not_found' },
  })
  assert.deepEqual(await router.handle(request('/coffees/TX-01', 'POST')), {
    status: 405,
    body: { error: 'method_not_allowed' },
  })
})

test('ShopError from a handler becomes a 400 with its code and message', async () => {
  const router = new Router().add('POST', '/quote', () => {
    throw new ShopError('bad_quantity', 'Quantity must be positive')
  })
  assert.deepEqual(await router.handle(request('/quote', 'POST')), {
    status: 400,
    body: { error: 'bad_quantity', message: 'Quantity must be positive' },
  })
})

test('a not_found ShopError from a handler becomes a 404', async () => {
  const router = new Router().add('GET', '/coffees/:sku', () => {
    throw new ShopError('not_found', 'Coffee unavailable')
  })
  assert.deepEqual(await router.handle(request('/coffees/nope')), {
    status: 404,
    body: { error: 'not_found', message: 'Coffee unavailable' },
  })
})

test('unexpected errors and async rejections return a detail-free 500', async () => {
  const router = new Router()
  router.add('GET', '/sync', () => { throw new Error('secret sync detail') })
  router.add('GET', '/async', async () => { throw new Error('secret async detail') })

  assert.deepEqual(await router.handle(request('/sync')), {
    status: 500,
    body: { error: 'internal' },
  })
  assert.deepEqual(await router.handle(request('/async')), {
    status: 500,
    body: { error: 'internal' },
  })
})

test('invalid percent encoding returns bad_path even on an unknown path', async () => {
  const router = new Router().add('GET', '/coffees/:sku', () => ({ status: 200, body: {} }))
  assert.deepEqual(await router.handle(request('/coffees/%E0%A4%A')), {
    status: 400,
    body: { error: 'bad_path' },
  })
  assert.deepEqual(await router.handle(request('/missing/%')), {
    status: 400,
    body: { error: 'bad_path' },
  })
})

test('route params are merged without mutating the request or its params', async () => {
  const originalParams = { existing: 'yes', sku: 'old' }
  const req = request('/coffees/new', 'GET', { params: originalParams })
  const router = new Router().add('GET', '/coffees/:sku', (received) => ({
    status: 200,
    body: received.params,
  }))

  assert.deepEqual(await router.handle(req), {
    status: 200,
    body: { existing: 'yes', sku: 'new' },
  })
  assert.deepEqual(originalParams, { existing: 'yes', sku: 'old' })
  assert.equal(req.params, originalParams)
})

test('method matching is case-insensitive and handlers may be asynchronous', async () => {
  const router = new Router().add('get', '/coffees/:sku', async (req) => ({
    status: 200,
    body: { sku: req.params?.sku },
  }))
  assert.deepEqual(await router.handle(request('/coffees/TX', 'GET')), {
    status: 200,
    body: { sku: 'TX' },
  })
})
