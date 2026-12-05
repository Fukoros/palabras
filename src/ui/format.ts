import type { Day } from '../learning/types'

/** "2026-12-05" → "5 déc." */
export function formatDay(day: Day): string {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
}

/** 0.8 → "80 %" */
export function formatPercent(rate: number): string {
  return `${Math.round(rate * 100)} %`
}
