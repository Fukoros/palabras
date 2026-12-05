import { describe, expect, it } from 'vitest'
import { addDays } from './days'
import { dailyQueue, pickSentence } from './queue'
import { answer, markKnown } from './srs'
import { emptyProgress, type Progress, type Word } from './types'

const today = '2026-12-05'
const yesterday = addDays(today, -1)

/** 30 words ranked 1001…1030, named w1001…w1030. */
const words: Word[] = Array.from({ length: 30 }, (_, i) => ({
  word: `w${1001 + i}`,
  rank: 1001 + i,
  meanings: [],
  sentences: [],
}))

const names = (progress: Progress, day = today, newPerDay?: number) =>
  dailyQueue(progress, words, 'es-fr', day, newPerDay).map((item) => item.word.word)

describe('daily queue', () => {
  it('the first day gives the 10 most frequent words', () => {
    expect(names(emptyProgress())).toEqual(words.slice(0, 10).map((w) => w.word))
  })

  it('the number of new words per day can be changed', () => {
    expect(names(emptyProgress(), today, 3)).toEqual(['w1001', 'w1002', 'w1003'])
  })

  it('new words started today count toward the 10', () => {
    let progress = answer(emptyProgress(), 'w1001', 'es-fr', true, today)
    progress = answer(progress, 'w1002', 'es-fr', true, today)
    const queue = names(progress)
    expect(queue).toHaveLength(8)
    expect(queue[0]).toBe('w1003')
  })

  it('the next day brings 10 more new words, after the reviews that are due', () => {
    let progress = emptyProgress()
    for (const w of words.slice(0, 10)) progress = answer(progress, w.word, 'es-fr', true, yesterday)
    const queue = names(progress)
    expect(queue.slice(0, 10)).toEqual(words.slice(0, 10).map((w) => w.word))
    expect(queue.slice(10)).toEqual(words.slice(10, 20).map((w) => w.word))
  })

  it('cards that are not due yet are left out', () => {
    let progress = answer(emptyProgress(), 'w1001', 'es-fr', true, yesterday)
    progress = answer(progress, 'w1001', 'es-fr', true, today) // now due in 3 days
    expect(names(progress, today, 0)).toEqual([])
    expect(names(progress, addDays(today, 3), 0)).toEqual(['w1001'])
  })

  it('the most overdue reviews come first', () => {
    let progress = answer(emptyProgress(), 'w1001', 'es-fr', true, yesterday)
    progress = answer(progress, 'w1002', 'es-fr', true, addDays(today, -5))
    expect(names(progress, today, 0)).toEqual(['w1002', 'w1001'])
  })

  it('a card missed today comes back at the end of the session', () => {
    const progress = answer(emptyProgress(), 'w1001', 'es-fr', false, today)
    const queue = names(progress)
    expect(queue.at(-1)).toBe('w1001')
    expect(queue).toHaveLength(10)
  })

  it('"Je connais déjà" removes the word for good and does not use up a new word', () => {
    const progress = markKnown(emptyProgress(), 'w1001', 'es-fr', today)
    const queue = names(progress)
    expect(queue).not.toContain('w1001')
    expect(queue).toHaveLength(10)
    expect(names(progress, addDays(today, 100))).not.toContain('w1001')
  })

  it('only looks at cards of the asked direction', () => {
    const progress = answer(emptyProgress(), 'w1001', 'fr-es', true, today)
    expect(names(progress)[0]).toBe('w1001')
  })
})

describe('pickSentence', () => {
  const word: Word = {
    word: 'bosque',
    rank: 1010,
    meanings: [],
    sentences: [
      [1, 0, 6],
      [2, 3, 9],
    ],
  }

  it('picks a different sentence than last time', () => {
    for (const r of [0, 0.5, 0.99]) {
      expect(pickSentence(word, 1, () => r)?.[0]).toBe(2)
      expect(pickSentence(word, 2, () => r)?.[0]).toBe(1)
    }
  })

  it('reuses the only sentence when there is just one', () => {
    expect(pickSentence({ ...word, sentences: [[1, 0, 6]] }, 1)?.[0]).toBe(1)
  })

  it('gives nothing when the word has no sentence (pas de contexte)', () => {
    expect(pickSentence({ ...word, sentences: [] })).toBeUndefined()
  })
})
