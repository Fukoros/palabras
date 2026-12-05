// Spaced repetition: when each card comes back.

import { addDays } from './days'
import { cardKey, type Card, type Day, type Direction, type Progress } from './types'

export const START_EASE = 2.5
export const MIN_EASE = 1.3
/** How much ease a wrong answer costs. */
export const EASE_PENALTY = 0.2

export function newCard(word: string, direction: Direction, today: Day): Card {
  return { word, direction, introduced: today, due: today, interval: 0, ease: START_EASE, lapses: 0 }
}

/**
 * The card after an answer.
 * Right: 1 day, then 3 days, then the last wait × ease (3 → 8 → 20 → 50 days…).
 * Wrong: back again today, the ease drops so it grows more slowly, and it restarts at 1 day.
 */
export function schedule(card: Card, correct: boolean, today: Day): Card {
  if (!correct) {
    return {
      ...card,
      interval: 0,
      due: today,
      ease: Math.max(MIN_EASE, card.ease - EASE_PENALTY),
      lapses: card.lapses + 1,
      lastAnswered: today,
    }
  }
  const interval = card.interval === 0 ? 1 : card.interval === 1 ? 3 : Math.round(card.interval * card.ease)
  return { ...card, interval, due: addDays(today, interval), lastAnswered: today }
}

/**
 * Records an answer: updates (or creates) the card and adds it to the history.
 * `sentenceId` is the sentence that was shown, if any.
 */
export function answer(
  progress: Progress,
  word: string,
  direction: Direction,
  correct: boolean,
  today: Day,
  sentenceId?: number,
): Progress {
  const key = cardKey(word, direction)
  const card = progress.cards[key] ?? newCard(word, direction, today)
  const updated = { ...schedule(card, correct, today), lastSentenceId: sentenceId ?? card.lastSentenceId }
  return {
    cards: { ...progress.cards, [key]: updated },
    answers: [...progress.answers, { word, direction, day: today, correct }],
  }
}

/** "Je connais déjà": the card is removed from the queue for good. */
export function markKnown(progress: Progress, word: string, direction: Direction, today: Day): Progress {
  const key = cardKey(word, direction)
  const card = progress.cards[key] ?? newCard(word, direction, today)
  return { ...progress, cards: { ...progress.cards, [key]: { ...card, known: true } } }
}
