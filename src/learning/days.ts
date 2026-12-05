import type { Day } from './types'

/** The local calendar day of a date, as "YYYY-MM-DD". */
export function toDay(date: Date): Day {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** The day `n` days after `day` (or before, if `n` is negative). */
export function addDays(day: Day, n: number): Day {
  const [y, m, d] = day.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d + n))
  return date.toISOString().slice(0, 10)
}
