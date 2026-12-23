import { ShopError } from './types.ts'
import type { Order, OrderEvent, OrderLine, OrderStatus } from './types.ts'

export function nextStatus(status: OrderStatus, event: OrderEvent): OrderStatus {
  if (event === 'cancel' && (status === 'pending' || status === 'paid' || status === 'preparing')) {
    return 'cancelled'
  }
  if (event === 'refund' && (status === 'delivered' || status === 'shipped')) {
    return 'refunded'
  }

  const transitions: Partial<Record<OrderStatus, Partial<Record<OrderEvent, OrderStatus>>>> = {
    pending: { pay: 'paid' },
    paid: { prepare: 'preparing' },
    preparing: { ship: 'shipped' },
    shipped: { deliver: 'delivered' },
  }
  const next = transitions[status]?.[event]
  if (next !== undefined) return next

  throw new ShopError('bad_transition', `Transition impossible : ${status} + ${event}`)
}

export function createOrder(id: string, lines: OrderLine[], totalCents: number, now: number): Order {
  if (lines.length === 0) {
    throw new ShopError('empty_order', 'Une commande doit contenir au moins une ligne')
  }
  return {
    id,
    lines: lines.map((line) => ({ ...line })),
    totalCents,
    status: 'pending',
    history: [{ status: 'pending', at: now }],
  }
}

export function advance(order: Order, event: OrderEvent, now: number): Order {
  const status = nextStatus(order.status, event)
  return {
    ...order,
    lines: order.lines.map((line) => ({ ...line })),
    status,
    history: [...order.history, { status, at: now }],
  }
}
