import { ShopError } from './types.ts'

const badAmount = (): ShopError => new ShopError('bad_amount', 'Montant invalide')

/** Formate un montant entier en centimes avec des espaces ordinaires. */
export function formatEuro(cents: number): string {
  const sign = cents < 0 ? '-' : ''
  const absolute = Math.abs(cents)
  const euros = Math.floor(absolute / 100)
  const remainder = absolute % 100
  const grouped = String(euros).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  return `${sign}${grouped},${String(remainder).padStart(2, '0')} €`
}

/**
 * Analyse un montant au format européen. Les espaces peuvent servir de
 * séparateurs de milliers et la virgule ou le point peuvent servir de séparateur
 * décimal.
 */
export function parseEuro(text: string): number {
  if (typeof text !== 'string') throw badAmount()

  let value = text.trim()
  if (value.length === 0) throw badAmount()

  // Le symbole € est facultatif, mais ne peut apparaître qu'en fin de montant.
  if (value.includes('€')) {
    if (!value.endsWith('€')) throw badAmount()
    value = value.slice(0, -1).trimEnd()
    if (value.length === 0 || value.includes('€')) throw badAmount()
  }

  let sign = 1
  if (value.startsWith('-')) {
    sign = -1
    value = value.slice(1).trimStart()
  } else if (value.startsWith('+')) {
    value = value.slice(1).trimStart()
  }
  if (value.length === 0 || /[A-Za-zÀ-ÿ]/.test(value)) throw badAmount()
  if (
    /\s/.test(value) &&
    !/^\d{1,3}(?:[ \u00a0\u202f]\d{3})+(?:[.,]\d{1,2})?$/.test(value)
  ) {
    throw badAmount()
  }

  // Les espaces sont acceptés entre les groupes de chiffres, y compris autour
  // du séparateur décimal, mais pas à l'intérieur du symbole monétaire.
  value = value.replace(/[\s\u00a0\u202f]/g, '')
  if (value.length === 0 || !/^[\d.,]+$/.test(value)) throw badAmount()

  const comma = value.lastIndexOf(',')
  const dot = value.lastIndexOf('.')
  if (comma >= 0 && dot >= 0) {
    // Si les deux séparateurs sont présents, le dernier est décimal et l'autre
    // doit former des groupes de trois chiffres avant lui.
    const decimalAt = Math.max(comma, dot)
    const groupingAt = Math.min(comma, dot)
    const integerPart = value.slice(0, decimalAt)
    const fractionPart = value.slice(decimalAt + 1)
    const integerDigits = integerPart.replace(/[.,]/g, '')
    if (
      !/^\d+$/.test(integerDigits) ||
      !/^\d{1,2}$/.test(fractionPart) ||
      !/^\d{1,3}(?:[.,]\d{3})+$/.test(integerPart)
    ) {
      throw badAmount()
    }
    // Le séparateur de regroupement doit être celui qui précède le décimal.
    if (groupingAt < 0 || value.slice(0, decimalAt).indexOf(value[groupingAt]) < 0) {
      throw badAmount()
    }
    value = `${integerDigits}.${fractionPart}`
  } else if (comma >= 0 || dot >= 0) {
    const separator = comma >= 0 ? ',' : '.'
    const first = value.indexOf(separator)
    const last = value.lastIndexOf(separator)
    if (first !== last) {
      const parts = value.split(separator)
      if (
        parts.length < 2 ||
        !/^\d{1,3}$/.test(parts[0]) ||
        parts.slice(1).some((part) => !/^\d{3}$/.test(part))
      ) {
        throw badAmount()
      }
      value = parts.join('')
    } else {
      const parts = value.split(separator)
      if (!/^\d+$/.test(parts[0]) || !/^\d{1,2}$/.test(parts[1])) {
        throw badAmount()
      }
      value = `${parts[0]}.${parts[1]}`
    }
  } else {
    if (!/^\d+$/.test(value)) throw badAmount()
  }

  const [integerPart, fractionPart = ''] = value.split('.')
  if (!/^\d+$/.test(integerPart) || !/^\d{0,2}$/.test(fractionPart)) {
    throw badAmount()
  }
  const cents = Number(integerPart) * 100 + Number(fractionPart.padEnd(2, '0') || '0')
  if (!Number.isSafeInteger(cents)) throw badAmount()
  return sign * cents
}

/** Calcule la part de TVA incluse dans un prix TTC, arrondie au centime. */
export function vatIncluded(totalCents: number, rate: number): number {
  return Math.round((totalCents * rate) / (1 + rate))
}

/**
 * Répartit un total au prorata des poids avec la méthode du plus grand reste.
 * Les égalités de reste sont départagées par le plus petit indice.
 */
export function splitCents(totalCents: number, weights: number[]): number[] {
  if (weights.length === 0) return []

  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0)
  if (totalWeight === 0) {
    const result = weights.map(() => 0)
    result[0] = totalCents
    return result
  }

  const exact = weights.map((weight) => (totalCents * weight) / totalWeight)
  const result = exact.map((value) => Math.floor(value))
  let remaining = totalCents - result.reduce((sum, value) => sum + value, 0)

  const order = exact
    .map((value, index) => ({ index, remainder: value - Math.floor(value) }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index)

  for (let i = 0; i < remaining; i += 1) {
    result[order[i % order.length].index] += 1
  }
  return result
}
