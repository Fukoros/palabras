// What the study screen shows next. No DOM here, so it can be tested.

import type { SentencePair, Vocabulary } from '../data'
import { dailyQueue, pickSentence } from '../learning/queue'
import type { Card, Day, Direction, Progress, Word } from '../learning/types'

export interface PromptSentence {
  id: number
  /** The Spanish sentence cut around the highlighted word. */
  before: string
  form: string
  after: string
  author: string | null
  french: { id: number; text: string; author: string | null }
}

export interface Prompt {
  word: Word
  card?: Card
  /** Undefined when the word has no sentence: show it alone with "pas de contexte". */
  sentence?: PromptSentence
  /** Cards left in today's queue, this one included. */
  remaining: number
}

/** Cuts a sentence into the text before the word, the word, and the text after. */
export function splitSentence(text: string, start: number, end: number) {
  return { before: text.slice(0, start), form: text.slice(start, end), after: text.slice(end) }
}

/** The next card to ask today, or undefined when today's work is done. */
export function nextPrompt(
  progress: Progress,
  vocabulary: Vocabulary,
  direction: Direction,
  today: Day,
  random: () => number = Math.random,
): Prompt | undefined {
  const queue = dailyQueue(progress, vocabulary.words, direction, today)
  const first = queue[0]
  if (!first) return undefined
  const prompt: Prompt = { word: first.word, card: first.card, remaining: queue.length }

  const picked = pickSentence(first.word, first.card?.lastSentenceId, random)
  const pair: SentencePair | undefined = picked && vocabulary.sentences[picked[0]]
  if (picked && pair) {
    const [id, start, end] = picked
    const [text, author, frId, frText, frAuthor] = pair
    prompt.sentence = { id, ...splitSentence(text, start, end), author, french: { id: frId, text: frText, author: frAuthor } }
  }
  return prompt
}
