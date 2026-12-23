import { ShopError } from './types.ts'
import type { OrderLine } from './types.ts'

interface Reservation {
  quantities: Map<string, number>
  startedAt: number
  ttlMs: number
}

/** Stock avec réservations temporaires, toutes les quantités étant en unités. */
export class Inventory {
  private readonly stock: Record<string, number>
  private readonly reservations = new Map<string, Reservation>()

  constructor(stock: Record<string, number>) {
    // Ne pas laisser le stock extérieur modifier l'état de l'inventaire.
    this.stock = { ...stock }
  }

  available(sku: string, now: number): number {
    if (!Object.prototype.hasOwnProperty.call(this.stock, sku)) return 0

    let reserved = 0
    for (const reservation of this.reservations.values()) {
      if (now >= reservation.startedAt + reservation.ttlMs) continue
      reserved += reservation.quantities.get(sku) ?? 0
    }
    return (this.stock[sku] ?? 0) - reserved
  }

  reserve(id: string, lines: OrderLine[], now: number, ttlMs: number = 900000): void {
    const existing = this.reservations.get(id)
    if (existing && now < existing.startedAt + existing.ttlMs) {
      throw new ShopError('duplicate_reservation', 'duplicate_reservation')
    }

    const quantities = new Map<string, number>()
    for (const line of lines) {
      quantities.set(line.sku, (quantities.get(line.sku) ?? 0) + line.qty)
    }

    // Vérifier toutes les lignes avant de créer la moindre réservation.
    for (const [sku, quantity] of quantities) {
      if (this.available(sku, now) < quantity) {
        throw new ShopError('out_of_stock', 'out_of_stock')
      }
    }

    this.reservations.set(id, { quantities, startedAt: now, ttlMs })
  }

  release(id: string): void {
    this.reservations.delete(id)
  }

  commit(id: string, now: number): void {
    const reservation = this.reservations.get(id)
    if (!reservation || now >= reservation.startedAt + reservation.ttlMs) {
      throw new ShopError('reservation_not_found', 'reservation_not_found')
    }

    for (const [sku, quantity] of reservation.quantities) {
      this.stock[sku] = (this.stock[sku] ?? 0) - quantity
    }
    this.reservations.delete(id)
  }
}
