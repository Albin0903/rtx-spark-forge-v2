import { ShopError } from './types.ts'

function badCsv(): ShopError {
  return new ShopError('bad_csv', 'CSV invalide')
}

/** Parse du CSV RFC 4180, avec un séparateur configurable. */
export function parseCsv(text: string, separator: string = ';'): string[][] {
  if (text.charCodeAt(0) === 0xfeff) {
    text = text.slice(1)
  }
  if (text.length === 0) {
    return []
  }

  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false
  let atFieldStart = true
  let justEndedRow = false
  let i = 0

  while (i < text.length) {
    const char = text[i]

    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i += 2
          continue
        }
        inQuotes = false
        i += 1
        continue
      }
      field += char
      i += 1
      continue
    }

    if (char === separator) {
      row.push(field)
      field = ''
      atFieldStart = true
      justEndedRow = false
      i += 1
      continue
    }

    if ((char === '\n' || char === '\r') && !inQuotes) {
      if (char === '\r' && text[i + 1] === '\n') {
        i += 1
      }
      row.push(field)
      rows.push(row)
      row = []
      field = ''
      atFieldStart = true
      justEndedRow = true
      i += 1
      continue
    }

    if (char === '"' && atFieldStart) {
      inQuotes = true
      atFieldStart = false
      justEndedRow = false
      i += 1
      continue
    }

    field += char
    atFieldStart = false
    justEndedRow = false
    i += 1
  }

  if (inQuotes) {
    throw badCsv()
  }

  // Un saut de ligne final ne crée pas une ligne vide supplémentaire.
  if (!justEndedRow || field.length > 0 || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

function needsQuotes(value: string, separator: string): boolean {
  return value.includes(separator) || value.includes('"') || value.includes('\n') || value.includes('\r')
}

/** Sérialise des lignes CSV et protège les cellules texte contre les tableurs. */
export function toCsv(rows: (string | number)[][], separator: string = ';'): string {
  return rows.map((row) => row.map((cell) => {
    let value: string
    if (typeof cell === 'number') {
      value = String(cell)
    } else {
      value = /^[=+\-@]/.test(cell) ? `'${cell}` : cell
    }
    if (needsQuotes(value, separator)) {
      return `"${value.replaceAll('"', '""')}"`
    }
    return value
  }).join(separator)).join('\r\n') + (rows.length > 0 ? '\r\n' : '')
}
