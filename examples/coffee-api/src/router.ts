import { ShopError } from './types.ts'
import type { ApiRequest, ApiResponse, Handler } from './types.ts'

interface Route {
  method: string
  segments: string[]
  handler: Handler
  order: number
}

function withoutFinalSlash(path: string): string {
  if (path === '/') return path
  return path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path
}

function splitPath(path: string): string[] {
  const normalized = withoutFinalSlash(path)
  if (normalized === '/') return []
  return normalized.slice(1).split('/')
}

function isMoreSpecific(left: Route, right: Route): boolean {
  const common = Math.min(left.segments.length, right.segments.length)
  for (let index = 0; index < common; index += 1) {
    const leftParameter = left.segments[index].startsWith(':')
    const rightParameter = right.segments[index].startsWith(':')
    if (leftParameter !== rightParameter) return !leftParameter
  }
  return left.segments.length < right.segments.length ||
    (left.segments.length === right.segments.length && left.order < right.order)
}

function decodePath(path: string): void {
  try {
    decodeURIComponent(path)
  } catch {
    throw new ShopError('bad_path', 'Invalid path encoding')
  }
}

function matchPath(route: Route, path: string): Record<string, string> | undefined {
  const segments = splitPath(path)
  if (segments.length !== route.segments.length) return undefined

  const params: Record<string, string> = {}
  for (let index = 0; index < segments.length; index += 1) {
    const expected = route.segments[index]
    if (expected.startsWith(':')) {
      try {
        params[expected.slice(1)] = decodeURIComponent(segments[index])
      } catch {
        throw new ShopError('bad_path', 'Invalid path encoding')
      }
    } else if (expected !== segments[index]) {
      return undefined
    }
  }
  return params
}

export class Router {
  private routes: Route[] = []

  add(method: string, pattern: string, handler: Handler): this {
    this.routes.push({
      method: method.toUpperCase(),
      segments: splitPath(withoutFinalSlash(pattern)),
      handler,
      order: this.routes.length,
    })
    return this
  }

  async handle(req: ApiRequest): Promise<ApiResponse> {
    const path = withoutFinalSlash(req.path)
    try {
      decodePath(path)
    } catch (error) {
      if (error instanceof ShopError && error.code === 'bad_path') {
        return { status: 400, body: { error: 'bad_path' } }
      }
      throw error
    }

    const pathMatches: { route: Route; params: Record<string, string> }[] = []
    try {
      for (const route of this.routes) {
        const params = matchPath(route, path)
        if (params !== undefined) pathMatches.push({ route, params })
      }
    } catch (error) {
      if (error instanceof ShopError && error.code === 'bad_path') {
        return { status: 400, body: { error: 'bad_path' } }
      }
      throw error
    }

    if (pathMatches.length === 0) {
      return { status: 404, body: { error: 'not_found' } }
    }

    const method = req.method.toUpperCase()
    const matchingMethod = pathMatches.find((match) => match.route.method === method)
    if (!matchingMethod) {
      return { status: 405, body: { error: 'method_not_allowed' } }
    }

    pathMatches.sort((left, right) => {
      if (isMoreSpecific(left.route, right.route)) return -1
      if (isMoreSpecific(right.route, left.route)) return 1
      return 0
    })
    const selected = pathMatches.find((match) => match.route.method === method) ?? matchingMethod

    try {
      const handlerRequest: ApiRequest = {
        ...req,
        params: { ...req.params, ...selected.params },
      }
      return await selected.route.handler(handlerRequest)
    } catch (error) {
      if (error instanceof ShopError) {
        if (error.code === 'not_found') {
          return { status: 404, body: { error: 'not_found', message: error.message } }
        }
        return { status: 400, body: { error: error.code, message: error.message } }
      }
      return { status: 500, body: { error: 'internal' } }
    }
  }
}
