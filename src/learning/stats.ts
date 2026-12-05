// Numbers for the stats page.

import { addDays } from './days'
import type { Day, Progress } from './types'

export interface MissedWord {
  word: string
  wrong: number
  total: number
}

/** Words with the most wrong answers, most missed first (ties: lower success rate first). */
export function mostMissed(progress: Progress, limit = 10): MissedWord[] {
  const byWord = new Map<string, MissedWord>()
  for (const a of progress.answers) {
    const entry = byWord.get(a.word) ?? { word: a.word, wrong: 0, total: 0 }
    entry.total++
    if (!a.correct) entry.wrong++
    byWord.set(a.word, entry)
  }
  return [...byWord.values()]
    .filter((e) => e.wrong > 0)
    .sort((a, b) => b.wrong - a.wrong || b.wrong / b.total - a.wrong / a.total || a.word.localeCompare(b.word))
    .slice(0, limit)
}

export interface DayResult {
  day: Day
  right: number
  total: number
  /** Share of right answers, from 0 to 1. */
  rate: number
}

/** Success rate for each day with answers, oldest first. */
export function successByDay(progress: Progress): DayResult[] {
  const byDay = new Map<Day, DayResult>()
  for (const a of progress.answers) {
    const entry = byDay.get(a.day) ?? { day: a.day, right: 0, total: 0, rate: 0 }
    entry.total++
    if (a.correct) entry.right++
    byDay.set(a.day, entry)
  }
  return [...byDay.values()]
    .map((e) => ({ ...e, rate: e.right / e.total }))
    .sort((a, b) => (a.day < b.day ? -1 : 1))
}

export interface Totals {
  /** Cards whose last answer was right (they wait at least a day before coming back). */
  learned: number
  /** Cards started but missed last time. */
  learning: number
  /** Words removed with "Je connais déjà". */
  alreadyKnown: number
}

export function totals(progress: Progress): Totals {
  const result: Totals = { learned: 0, learning: 0, alreadyKnown: 0 }
  for (const card of Object.values(progress.cards)) {
    if (card.known) result.alreadyKnown++
    else if (card.interval > 0) result.learned++
    else result.learning++
  }
  return result
}

/**
 * The last `count` days up to `today`, oldest first, with their result.
 * Days without answers have no result, so a chart can show a gap.
 */
export function recentDays(progress: Progress, today: Day, count = 14): { day: Day; result?: DayResult }[] {
  const byDay = new Map(successByDay(progress).map((r) => [r.day, r]))
  return Array.from({ length: count }, (_, i) => {
    const day = addDays(today, i - count + 1)
    return { day, result: byDay.get(day) }
  })
}
