// The list of words you have met, for the "Mots" page.

import type { Card, Direction, Progress, Word } from '../learning/types'

/** Same groups as the totals on the stats page. */
export type WordStatus = 'learning' | 'learned' | 'known'

export interface VocabularyRow {
  word: Word
  card: Card
  status: WordStatus
}

export function statusOf(card: Card): WordStatus {
  if (card.known) return 'known'
  return card.interval > 0 ? 'learned' : 'learning'
}

/** Lowercase without accents, so "foret" finds "Forêt" and "arbol" finds "árbol". */
export function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

/**
 * The words you have met in this direction, last answered first.
 * `query` matches the Spanish word or any French meaning, ignoring accents.
 */
export function vocabularyList(
  progress: Progress,
  words: Word[],
  direction: Direction,
  options: { status?: WordStatus; query?: string } = {},
): VocabularyRow[] {
  const byName = new Map(words.map((w) => [w.word, w]))
  const query = fold(options.query?.trim() ?? '')
  const rows: VocabularyRow[] = []
  for (const card of Object.values(progress.cards)) {
    const word = byName.get(card.word)
    if (!word || card.direction !== direction) continue
    const status = statusOf(card)
    if (options.status && status !== options.status) continue
    if (query && !matches(word, query)) continue
    rows.push({ word, card, status })
  }
  const lastSeen = (c: Card) => c.lastAnswered ?? c.introduced
  return rows.sort(
    (a, b) => (lastSeen(a.card) < lastSeen(b.card) ? 1 : lastSeen(a.card) > lastSeen(b.card) ? -1 : 0) || a.word.word.localeCompare(b.word.word, 'es'),
  )
}

function matches(word: Word, query: string): boolean {
  if (fold(word.word).includes(query)) return true
  return word.meanings.some((m) => m.glosses.some((g) => fold(g).includes(query)))
}
