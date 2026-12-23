import { ShopError } from './types.ts'
import type { Coffee, OrderLine } from './types.ts'

function checkedQuantity(qty: number): number {
  if (!Number.isInteger(qty) || qty < 1) {
    throw new ShopError('bad_quantity', 'La quantité doit être un entier supérieur ou égal à 1')
  }
  return Math.min(qty, 20)
}

export function addLine(cart: OrderLine[], sku: string, qty: number): OrderLine[] {
  const quantity = checkedQuantity(qty)
  const index = cart.findIndex((line) => line.sku === sku)

  if (index === -1) {
    return [...cart, { sku, qty: quantity }]
  }

  return cart.map((line, lineIndex) => {
    if (lineIndex !== index) return line
    return { ...line, qty: Math.min(line.qty + quantity, 20) }
  })
}

export function setQty(cart: OrderLine[], sku: string, qty: number): OrderLine[] {
  const index = cart.findIndex((line) => line.sku === sku)
  if (index === -1) {
    throw new ShopError('not_in_cart', `Le produit ${sku} est absent du panier`)
  }

  if (qty === 0) {
    return cart.filter((_, lineIndex) => lineIndex !== index)
  }

  const quantity = checkedQuantity(qty)
  return cart.map((line, lineIndex) => {
    if (lineIndex !== index) return line
    return { ...line, qty: quantity }
  })
}

export function subtotal(cart: OrderLine[], coffees: Coffee[]): number {
  const prices = new Map(coffees.map((coffee) => [coffee.sku, coffee.priceCents]))
  let total = 0

  for (const line of cart) {
    const price = prices.get(line.sku)
    if (price === undefined) {
      throw new ShopError('unknown_sku', `Produit inconnu : ${line.sku}`)
    }
    total += price * line.qty
  }

  return total
}
