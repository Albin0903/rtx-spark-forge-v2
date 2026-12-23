import { ShopError } from './types.ts'

const DAY_MS = 24 * 60 * 60 * 1000

interface CalendarDate {
  year: number
  month: number
  day: number
}

function parseDate(value: string): CalendarDate {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) {
    throw new ShopError('bad_date', `Invalid date: ${value}`)
  }

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(0)
  date.setUTCHours(0, 0, 0, 0)
  date.setUTCFullYear(year, month - 1, day)

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new ShopError('bad_date', `Invalid date: ${value}`)
  }

  return { year, month, day }
}

function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
}

function daysInMonth(year: number, month: number): number {
  const lengths = [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  return lengths[month - 1]
}

function addDays(date: CalendarDate, days: number): CalendarDate {
  const value = new Date(0)
  value.setUTCHours(0, 0, 0, 0)
  value.setUTCFullYear(date.year, date.month - 1, date.day + days)
  return {
    year: value.getUTCFullYear(),
    month: value.getUTCMonth() + 1,
    day: value.getUTCDate(),
  }
}

function addMonths(date: CalendarDate, months: number): CalendarDate {
  const monthIndex = date.year * 12 + date.month - 1 + months
  const year = Math.floor(monthIndex / 12)
  const month = ((monthIndex % 12) + 12) % 12 + 1
  return {
    year,
    month,
    day: Math.min(date.day, daysInMonth(year, month)),
  }
}

function formatDate(date: CalendarDate): string {
  const year = String(date.year).padStart(4, '0')
  const month = String(date.month).padStart(2, '0')
  const day = String(date.day).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function nextDeliveries(
  start: string,
  every: 'week' | 'two-weeks' | 'month',
  count: number,
): string[] {
  const first = parseDate(start)
  if (!Number.isInteger(count) || count < 1 || count > 52) {
    throw new ShopError('bad_count', 'Delivery count must be an integer between 1 and 52')
  }

  const intervalDays = every === 'week' ? 7 : every === 'two-weeks' ? 14 : 0
  const deliveries: string[] = []

  for (let index = 0; index < count; index += 1) {
    const date = every === 'month'
      ? addMonths(first, index)
      : addDays(first, index * intervalDays)
    deliveries.push(formatDate(date))
  }

  return deliveries
}

export function skipDelivery(dates: string[], date: string): string[] {
  const index = dates.indexOf(date)
  if (index === -1) {
    throw new ShopError('not_scheduled', `Date not scheduled: ${date}`)
  }
  return [...dates.slice(0, index), ...dates.slice(index + 1)]
}
