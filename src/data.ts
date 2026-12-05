// Loads the vocabulary from data/. The files are served as separate assets, not bundled in the code.

import sentencesUrl from '../data/sentences.json?url'
import wordsUrl from '../data/words.json?url'
import type { Word } from './learning/types'

/** A Tatoeba sentence pair: [Spanish text, Spanish author, French ID, French text, French author]. */
export type SentencePair = [string, string | null, number, string, string | null]

export interface Vocabulary {
  words: Word[]
  sentences: Record<string, SentencePair>
}

export async function loadVocabulary(): Promise<Vocabulary> {
  const [words, sentences] = await Promise.all([fetchJson(wordsUrl), fetchJson(sentencesUrl)])
  return { words: words as Word[], sentences: sentences as Record<string, SentencePair> }
}

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${url}: ${response.status}`)
  return response.json()
}
