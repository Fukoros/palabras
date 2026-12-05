import { describe, expect, it } from 'vitest'
import type { Vocabulary } from '../data'
import { answer, markKnown } from '../learning/srs'
import { emptyProgress } from '../learning/types'
import { nextPrompt, splitSentence } from './prompt'

const today = '2026-12-05'

const vocabulary: Vocabulary = {
  words: [
    {
      word: 'bosque',
      rank: 1010,
      meanings: [{ pos: 'Nom commun', glosses: ['Forêt, bois'] }],
      sentences: [
        [1, 8, 15],
        [2, 0, 6],
      ],
    },
    { word: 'huevo', rank: 1020, meanings: [{ pos: 'Nom commun', glosses: ['Œuf'] }], sentences: [] },
  ],
  sentences: {
    1: ['Vivo en bosques.', 'ana', 11, "J'habite dans des forêts.", 'luc'],
    2: ['Bosque grande.', null, 22, 'Grande forêt.', null],
  },
}

describe('splitSentence', () => {
  it('cuts the sentence around the highlighted word', () => {
    expect(splitSentence('Vivo en bosques.', 8, 15)).toEqual({ before: 'Vivo en ', form: 'bosques', after: '.' })
  })
})

describe('next prompt', () => {
  it('shows the first word of the queue in one of its sentences, with the translation and authors', () => {
    const prompt = nextPrompt(emptyProgress(), vocabulary, 'es-fr', today, () => 0)!
    expect(prompt.word.word).toBe('bosque')
    expect(prompt.remaining).toBe(2)
    expect(prompt.sentence).toEqual({
      id: 1,
      before: 'Vivo en ',
      form: 'bosques',
      after: '.',
      author: 'ana',
      french: { id: 11, text: "J'habite dans des forêts.", author: 'luc' },
    })
  })

  it('shows a different sentence than last time', () => {
    const progress = answer(emptyProgress(), 'bosque', 'es-fr', false, today, 1)
    const prompt = nextPrompt(progress, { ...vocabulary, words: [vocabulary.words[0]] }, 'es-fr', today, () => 0)!
    expect(prompt.sentence?.id).toBe(2)
  })

  it('shows the word alone when it has no sentence', () => {
    const progress = markKnown(emptyProgress(), 'bosque', 'es-fr', today)
    const prompt = nextPrompt(progress, vocabulary, 'es-fr', today)!
    expect(prompt.word.word).toBe('huevo')
    expect(prompt.sentence).toBeUndefined()
  })

  it('gives nothing when today is done', () => {
    let progress = answer(emptyProgress(), 'bosque', 'es-fr', true, today)
    progress = answer(progress, 'huevo', 'es-fr', true, today)
    expect(nextPrompt(progress, vocabulary, 'es-fr', today)).toBeUndefined()
  })
})
