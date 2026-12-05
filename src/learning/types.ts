// Shapes shared by the learning logic.

/** A word from data/words.json. */
export interface Word {
  word: string
  rank: number
  meanings: { pos: string; glosses: string[] }[]
  /** [Tatoeba sentence ID, start, end] of the word in the Spanish sentence. */
  sentences: [number, number, number][]
}

/** Which way a card is asked: Spanish shown → French answer, or the reverse (later). */
export type Direction = 'es-fr' | 'fr-es'

/** A calendar day in the learner's time zone, as "YYYY-MM-DD". */
export type Day = string

/** What the learner knows about one word in one direction. */
export interface Card {
  word: string
  direction: Direction
  /** Day the card was first shown. */
  introduced: Day
  /** Next day the card should be asked. */
  due: Day
  /** Days between the last answer and `due`. 0 means "again today". */
  interval: number
  /** How fast the interval grows after a right answer. */
  ease: number
  /** Number of wrong answers. */
  lapses: number
  /** Day of the last answer, if any. */
  lastAnswered?: Day
  /** Tatoeba ID of the sentence shown last time, to show a different one next time. */
  lastSentenceId?: number
  /** Set by "Je connais déjà": the card is never asked again. */
  known?: boolean
}

/** One answer, kept for the stats. */
export interface Answer {
  word: string
  direction: Direction
  day: Day
  correct: boolean
}

/** Everything saved on the device. */
export interface Progress {
  /** Cards by `cardKey(word, direction)`. */
  cards: Record<string, Card>
  answers: Answer[]
}

export function cardKey(word: string, direction: Direction): string {
  return `${direction}:${word}`
}

export function emptyProgress(): Progress {
  return { cards: {}, answers: [] }
}
