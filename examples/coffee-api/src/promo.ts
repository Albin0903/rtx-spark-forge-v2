import type { Promo, PromoResult } from './types.ts'

/** Applique les codes promo dans l'ordre de leur première occurrence. */
export function applyPromos(
  subtotalCents: number,
  codes: string[],
  promos: Promo[],
  now: number,
): PromoResult {
  const applied: string[] = []
  const rejected: PromoResult['rejected'] = []
  const seen = new Set<string>()
  let discountCents = 0
  let freeShipping = false
  let nonStackableApplied = false

  for (const enteredCode of codes) {
    const code = enteredCode.trim().toLowerCase()
    if (seen.has(code)) continue
    seen.add(code)

    if (nonStackableApplied) {
      rejected.push({ code: enteredCode, reason: 'not_stackable' })
      continue
    }

    const promo = promos.find(
      (candidate) => candidate.code.trim().toLowerCase() === code,
    )
    if (!promo) {
      rejected.push({ code: enteredCode, reason: 'unknown' })
      continue
    }

    if (promo.expiresAt !== undefined && now >= promo.expiresAt) {
      rejected.push({ code: enteredCode, reason: 'expired' })
      continue
    }
    if (promo.minTotal !== undefined && subtotalCents < promo.minTotal) {
      rejected.push({ code: enteredCode, reason: 'min_total' })
      continue
    }
    if (!promo.stackable && applied.length > 0) {
      rejected.push({ code: enteredCode, reason: 'not_stackable' })
      continue
    }

    if (promo.kind === 'percent') {
      discountCents += Math.round(subtotalCents * promo.value / 100)
    } else if (promo.kind === 'fixed') {
      discountCents += promo.value
    } else {
      freeShipping = true
    }
    discountCents = Math.min(subtotalCents, discountCents)
    applied.push(promo.code)
    if (!promo.stackable) nonStackableApplied = true
  }

  return { discountCents, freeShipping, applied, rejected }
}
