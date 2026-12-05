// What every page shares: the vocabulary and the learner's progress.

import type { Vocabulary } from '../data'
import type { Direction, Progress, Word } from '../learning/types'
import type { ProgressStore } from '../storage/db'
import { h } from './dom'

export const DIRECTION: Direction = 'es-fr'

export class AppState {
  progress: Progress
  /** Whether the browser promised to keep our data (see requestPersistence). */
  persisted = false
  readonly vocabulary: Vocabulary
  readonly wordsByName: Map<string, Word>
  private readonly store: ProgressStore
  private saving = false

  constructor(vocabulary: Vocabulary, store: ProgressStore, progress: Progress) {
    this.vocabulary = vocabulary
    this.store = store
    this.progress = progress
    this.wordsByName = new Map(vocabulary.words.map((w) => [w.word, w]))
  }

  /**
   * Saves new progress. Returns false, and saves nothing, if a save is already running
   * (a double click on "Juste").
   */
  async save(next: Progress): Promise<boolean> {
    if (this.saving) return false
    this.saving = true
    try {
      this.progress = next
      await this.store.save(next)
      return true
    } finally {
      this.saving = false
    }
  }
}

/** A word's meanings, grouped by part of speech. */
export function meaningsList(word: Word) {
  return h(
    'dl',
    { class: 'meanings' },
    ...word.meanings.flatMap((m) => [h('dt', {}, m.pos), h('dd', {}, h('ul', {}, ...m.glosses.map((g) => h('li', {}, g))))]),
  )
}

/** "1 mot", "3 mots" */
export function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count > 1 ? pluralForm : singular}`
}
