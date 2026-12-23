import { ShopError } from './types.ts'

const EUROPEAN_COUNTRIES = new Set(['BE', 'LU', 'DE', 'CH', 'ES', 'IT'])

/** Calcule les frais de livraison en centimes. */
export function shippingCost(country: string, weightGrams: number, subtotalCents: number): number {
  if (!Number.isFinite(weightGrams) || weightGrams <= 0) {
    throw new ShopError('bad_weight')
  }

  const normalizedCountry = country.toUpperCase()

  if (normalizedCountry === 'FR') {
    if (subtotalCents >= 4500) return 0
    if (weightGrams <= 500) return 490
    if (weightGrams <= 2000) return 690
    return 990
  }

  if (EUROPEAN_COUNTRIES.has(normalizedCountry)) {
    if (normalizedCountry === 'CH') {
      return weightGrams <= 2000 ? 1490 : 1990
    }
    if (subtotalCents >= 9000) return 0
    return weightGrams <= 2000 ? 990 : 1490
  }

  throw new ShopError('country_not_served')
}
