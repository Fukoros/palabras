import { describe, expect, it } from 'vitest'
import { answer, markKnown } from './srs'
import { mostMissed, recentDays, successByDay, totals } from './stats'
import { emptyProgress, type Progress } from './types'

/** Applies [word, correct, day] answers in order. */
function play(moves: [string, boolean, string][], start: Progress = emptyProgress()): Progress {
  return moves.reduce((p, [word, correct, day]) => answer(p, word, 'es-fr', correct, day), start)
}

describe('most-missed words', () => {
  it('lists the words with the most wrong answers first', () => {
    const progress = play([
      ['huevo', false, '2026-12-01'],
      ['bosque', false, '2026-12-01'],
      ['bosque', false, '2026-12-01'],
      ['calma', true, '2026-12-01'],
      ['huevo', true, '2026-12-02'],
    ])
    expect(mostMissed(progress)).toEqual([
      { word: 'bosque', wrong: 2, total: 2 },
      { word: 'huevo', wrong: 1, total: 2 },
    ])
  })

  it('on a tie, the word with the lower success rate comes first', () => {
    const progress = play([
      ['huevo', false, '2026-12-01'],
      ['huevo', true, '2026-12-01'],
      ['bosque', false, '2026-12-01'],
    ])
    expect(mostMissed(progress).map((m) => m.word)).toEqual(['bosque', 'huevo'])
  })

  it('can be limited', () => {
    const progress = play([
      ['a', false, '2026-12-01'],
      ['b', false, '2026-12-01'],
      ['c', false, '2026-12-01'],
    ])
    expect(mostMissed(progress, 2)).toHaveLength(2)
  })
})

describe('success rate per day', () => {
  it('counts right answers out of all answers, oldest day first', () => {
    const progress = play([
      ['bosque', true, '2026-12-02'],
      ['huevo', false, '2026-12-01'],
      ['huevo', true, '2026-12-01'],
      ['calma', true, '2026-12-02'],
    ])
    expect(successByDay(progress)).toEqual([
      { day: '2026-12-01', right: 1, total: 2, rate: 0.5 },
      { day: '2026-12-02', right: 2, total: 2, rate: 1 },
    ])
  })

  it('is empty before the first answer', () => {
    expect(successByDay(emptyProgress())).toEqual([])
  })
})

describe('total learned', () => {
  it('counts learned, still-learning and already-known words separately', () => {
    let progress = play([
      ['bosque', true, '2026-12-01'],
      ['huevo', true, '2026-12-01'],
      ['calma', false, '2026-12-01'],
    ])
    progress = markKnown(progress, 'mesa', 'es-fr', '2026-12-01')
    expect(totals(progress)).toEqual({ learned: 2, learning: 1, alreadyKnown: 1 })
  })

  it('a learned word missed again goes back to learning', () => {
    const progress = play([
      ['bosque', true, '2026-12-01'],
      ['bosque', false, '2026-12-02'],
    ])
    expect(totals(progress)).toEqual({ learned: 0, learning: 1, alreadyKnown: 0 })
  })
})

describe('recent days', () => {
  it('lists the last days up to today, with gaps for days without answers', () => {
    const progress = play([
      ['bosque', true, '2026-12-03'],
      ['huevo', false, '2026-12-05'],
    ])
    const days = recentDays(progress, '2026-12-05', 3)
    expect(days.map((d) => d.day)).toEqual(['2026-12-03', '2026-12-04', '2026-12-05'])
    expect(days.map((d) => d.result?.rate)).toEqual([1, undefined, 0])
  })
})
