// What to ask today, and with which sentence.

import { cardKey, type Card, type Day, type Direction, type Progress, type Word } from './types'

export const NEW_WORDS_PER_DAY = 10

export interface QueueItem {
  word: Word
  /** Undefined for a word never seen before. */
  card?: Card
}

/**
 * Today's queue, in order:
 * 1. reviews that are due, the most overdue first (then the most frequent word first),
 * 2. new words in frequency order, up to `newPerDay` minus the new words already started today,
 * 3. cards missed today, so they come back at the end of the session.
 * Cards marked "Je connais déjà" never appear.
 */
export function dailyQueue(
  progress: Progress,
  words: Word[],
  direction: Direction,
  today: Day,
  newPerDay = NEW_WORDS_PER_DAY,
): QueueItem[] {
  const due: QueueItem[] = []
  const again: QueueItem[] = []
  const fresh: QueueItem[] = []
  let startedToday = 0
  for (const card of Object.values(progress.cards)) {
    if (card.direction === direction && card.introduced === today && !card.known) startedToday++
  }

  for (const word of [...words].sort((a, b) => a.rank - b.rank)) {
    const card = progress.cards[cardKey(word.word, direction)]
    if (!card) {
      if (fresh.length < newPerDay - startedToday) fresh.push({ word })
      continue
    }
    if (card.known || card.due > today) continue
    if (card.lastAnswered === today) again.push({ word, card })
    else due.push({ word, card })
  }

  due.sort((a, b) => (a.card!.due < b.card!.due ? -1 : a.card!.due > b.card!.due ? 1 : 0))
  return [...due, ...fresh, ...again]
}

/**
 * A sentence for the word, different from the one shown last time when there is a choice.
 * Undefined when the word has no sentence ("pas de contexte").
 */
export function pickSentence(
  word: Word,
  lastSentenceId?: number,
  random: () => number = Math.random,
): [number, number, number] | undefined {
  const choices = word.sentences.length > 1 ? word.sentences.filter(([id]) => id !== lastSentenceId) : word.sentences
  if (choices.length === 0) return undefined
  return choices[Math.floor(random() * choices.length)]
}
