import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { ShopError } from './types.ts'

let temporaryFileCounter = 0

function copyInitial<T>(value: T): T {
  return structuredClone(value)
}

function isMissingFile(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT'
}

/** Stockage JSON avec mise à jour sérialisée. */
export class JsonStore<T> {
  private readonly path: string
  private readonly initial: T
  private updates: Promise<void> = Promise.resolve()

  constructor(path: string, initial: T) {
    this.path = path
    this.initial = initial
  }

  async load(): Promise<T> {
    let text: string
    try {
      text = await readFile(this.path, 'utf8')
    } catch (error) {
      if (isMissingFile(error)) {
        return copyInitial(this.initial)
      }
      throw new ShopError('corrupt_store', 'Impossible de lire le stockage JSON')
    }

    try {
      return JSON.parse(text) as T
    } catch {
      throw new ShopError('corrupt_store', 'Le stockage JSON est illisible')
    }
  }

  async save(value: T): Promise<void> {
    const temporaryPath = `${this.path}.${process.pid}.${temporaryFileCounter++}.tmp`
    await mkdir(dirname(this.path), { recursive: true })
    try {
      await writeFile(temporaryPath, JSON.stringify(value), 'utf8')
      await rename(temporaryPath, this.path)
    } catch (error) {
      throw error
    }
  }

  update(change: (value: T) => T): Promise<T> {
    const result = this.updates.then(async () => {
      const current = await this.load()
      const next = change(current)
      await this.save(next)
      return next
    })

    this.updates = result.then(
      () => undefined,
      () => undefined,
    )
    return result
  }
}
