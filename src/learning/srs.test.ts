import { describe, expect, it } from 'vitest'
import { addDays, toDay } from './days'
import { answer, markKnown, newCard, schedule, START_EASE, MIN_EASE } from './srs'
import { cardKey, emptyProgress } from './types'

const today = '2026-12-05'

describe('days', () => {
  it('formats a date as its local day', () => {
    expect(toDay(new Date(2026, 0, 9, 23, 59))).toBe('2026-01-09')
  })

  it('adds days across months and years', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28')
  })
})

describe('cards', () => {
  it('a card exists per word and direction', () => {
    expect(cardKey('bosque', 'es-fr')).not.toBe(cardKey('bosque', 'fr-es'))
    let progress = answer(emptyProgress(), 'bosque', 'es-fr', true, today)
    progress = answer(progress, 'bosque', 'fr-es', false, today)
    expect(progress.cards[cardKey('bosque', 'es-fr')].interval).toBe(1)
    expect(progress.cards[cardKey('bosque', 'fr-es')].interval).toBe(0)
  })
})

describe('spaced repetition', () => {
  it('right answers wait 1 day, then 3 days, then longer and longer', () => {
    let card = newCard('bosque', 'es-fr', today)
    const waits: number[] = []
    for (let i = 0; i < 5; i++) {
      card = schedule(card, true, today)
      waits.push(card.interval)
    }
    expect(waits).toEqual([1, 3, 8, 20, 50])
    expect(card.due).toBe(addDays(today, 50))
  })

  it('a wrong answer brings the card back today and restarts it at 1 day', () => {
    let card = newCard('bosque', 'es-fr', today)
    card = schedule(card, true, today)
    card = schedule(card, true, today)
    card = schedule(card, false, today)
    expect(card.due).toBe(today)
    expect(card.interval).toBe(0)
    expect(card.lapses).toBe(1)
    expect(schedule(card, true, today).interval).toBe(1)
  })

  it('missed cards grow more slowly afterwards, down to a minimum', () => {
    let card = newCard('bosque', 'es-fr', today)
    card = schedule(card, false, today)
    expect(card.ease).toBeCloseTo(START_EASE - 0.2)
    for (let i = 0; i < 20; i++) card = schedule(card, false, today)
    expect(card.ease).toBe(MIN_EASE)
  })
})

describe('answer', () => {
  it('creates the card on the first answer and records the answer for the stats', () => {
    const progress = answer(emptyProgress(), 'bosque', 'es-fr', true, today, 867019)
    const card = progress.cards[cardKey('bosque', 'es-fr')]
    expect(card.introduced).toBe(today)
    expect(card.due).toBe('2026-12-06')
    expect(card.lastSentenceId).toBe(867019)
    expect(progress.answers).toEqual([{ word: 'bosque', direction: 'es-fr', day: today, correct: true }])
  })

  it('does not change the progress it was given', () => {
    const before = emptyProgress()
    answer(before, 'bosque', 'es-fr', true, today)
    expect(before).toEqual(emptyProgress())
  })
})

describe('Je connais déjà', () => {
  it('marks a new or started word as known', () => {
    let progress = markKnown(emptyProgress(), 'bosque', 'es-fr', today)
    expect(progress.cards[cardKey('bosque', 'es-fr')].known).toBe(true)
    progress = answer(progress, 'huevo', 'es-fr', false, today)
    progress = markKnown(progress, 'huevo', 'es-fr', today)
    expect(progress.cards[cardKey('huevo', 'es-fr')]).toMatchObject({ known: true, lapses: 1 })
  })
})
