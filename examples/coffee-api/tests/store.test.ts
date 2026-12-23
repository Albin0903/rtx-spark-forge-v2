import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { JsonStore } from '../src/store.ts'
import { ShopError } from '../src/types.ts'

async function temporaryDirectory(): Promise<string> {
  return mkdtemp(join(tmpdir(), 'brulerie-store-'))
}

async function removeDirectory(path: string): Promise<void> {
  await rm(path, { recursive: true, force: true })
}

test('load returns a copy of initial when the file does not exist', async () => {
  const directory = await temporaryDirectory()
  try {
    const initial = { nested: { count: 1 }, label: 'initial' }
    const store = new JsonStore(join(directory, 'missing.json'), initial)

    const first = await store.load()
    assert.deepEqual(first, initial)
    assert.notEqual(first, initial)
    assert.notEqual(first.nested, initial.nested)

    first.nested.count = 99
    first.label = 'changed'
    const second = await store.load()
    assert.deepEqual(second, initial)
  } finally {
    await removeDirectory(directory)
  }
})

test('load reads JSON already present in the file', async () => {
  const directory = await temporaryDirectory()
  try {
    const path = join(directory, 'store.json')
    await writeFile(path, JSON.stringify({ count: 4, values: ['a', 'b'] }), 'utf8')
    const store = new JsonStore(path, { count: 0, values: [] })

    assert.deepEqual(await store.load(), { count: 4, values: ['a', 'b'] })
  } finally {
    await removeDirectory(directory)
  }
})

test('an unreadable or malformed file raises corrupt_store', async () => {
  const directory = await temporaryDirectory()
  try {
    const path = join(directory, 'broken.json')
    await writeFile(path, '{not json', 'utf8')
    const store = new JsonStore(path, { count: 0 })

    await assert.rejects(store.load(), (error: unknown) => {
      assert.ok(error instanceof ShopError)
      assert.equal(error.code, 'corrupt_store')
      return true
    })
  } finally {
    await removeDirectory(directory)
  }
})

test('save creates parent directories and stores JSON through a temporary file', async () => {
  const directory = await temporaryDirectory()
  try {
    const path = join(directory, 'nested', 'deeper', 'store.json')
    const store = new JsonStore(path, { count: 0 })

    await store.save({ count: 7, values: ['x', 'y'] })
    assert.deepEqual(await store.load(), { count: 7, values: ['x', 'y'] })
    assert.equal(JSON.parse(await readFile(path, 'utf8')).count, 7)
    const files = await readdir(join(directory, 'nested', 'deeper'))
    assert.deepEqual(files, ['store.json'])
  } finally {
    await removeDirectory(directory)
  }
})

test('concurrent updates are serialized without lost modifications', async () => {
  const directory = await temporaryDirectory()
  try {
    const path = join(directory, 'store.json')
    const store = new JsonStore(path, { count: 0 })

    const results = await Promise.all(
      Array.from({ length: 25 }, () => store.update((value) => ({ count: value.count + 1 }))),
    )
    assert.deepEqual(results.map((value) => value.count), Array.from({ length: 25 }, (_, index) => index + 1))
    assert.deepEqual(await store.load(), { count: 25 })
  } finally {
    await removeDirectory(directory)
  }
})

test('a failed update does not block later updates', async () => {
  const directory = await temporaryDirectory()
  try {
    const path = join(directory, 'store.json')
    const store = new JsonStore(path, { count: 0 })

    await assert.rejects(
      store.update(() => {
        throw new Error('change failed')
      }),
      /change failed/,
    )
    const result = await store.update((value) => ({ count: value.count + 2 }))
    assert.deepEqual(result, { count: 2 })
    assert.deepEqual(await store.load(), { count: 2 })
  } finally {
    await removeDirectory(directory)
  }
})
