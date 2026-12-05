import { describe, expect, it } from 'vitest'
import { answer, markKnown } from '../learning/srs'
import { emptyProgress, type Word } from '../learning/types'
import { fold, vocabularyList } from './vocabulary'

const word = (name: string, gloss: string): Word => ({
  word: name,
  rank: 1000,
  meanings: [{ pos: 'Nom commun', glosses: [gloss] }],
  sentences: [],
})
const words = [word('bosque', 'Forêt, bois'), word('árbol', 'Arbre'), word('huevo', 'Œuf'), word('mesa', 'Table')]

function sample() {
  let p = emptyProgress()
  p = answer(p, 'bosque', 'es-fr', true, '2026-12-01')
  p = answer(p, 'árbol', 'es-fr', true, '2026-12-03')
  p = answer(p, 'huevo', 'es-fr', false, '2026-12-02')
  p = markKnown(p, 'mesa', 'es-fr', '2026-12-02')
  return p
}

const names = (rows: { word: Word }[]) => rows.map((r) => r.word.word)

describe('vocabulary list', () => {
  it('lists only words you have met, last answered first', () => {
    expect(names(vocabularyList(sample(), words, 'es-fr'))).toEqual(['árbol', 'huevo', 'mesa', 'bosque'])
  })

  it('gives each word its status: learning, learned or already known', () => {
    const rows = vocabularyList(sample(), words, 'es-fr')
    expect(Object.fromEntries(rows.map((r) => [r.word.word, r.status]))).toEqual({
      árbol: 'learned',
      bosque: 'learned',
      huevo: 'learning',
      mesa: 'known',
    })
  })

  it('can show one status only', () => {
    expect(names(vocabularyList(sample(), words, 'es-fr', { status: 'learned' }))).toEqual(['árbol', 'bosque'])
  })

  it('finds words by Spanish word or French meaning, ignoring accents and case', () => {
    expect(names(vocabularyList(sample(), words, 'es-fr', { query: 'ARBOL' }))).toEqual(['árbol'])
    expect(names(vocabularyList(sample(), words, 'es-fr', { query: 'foret' }))).toEqual(['bosque'])
  })

  it('only shows cards of the asked direction', () => {
    expect(vocabularyList(sample(), words, 'fr-es')).toEqual([])
  })
})

describe('fold', () => {
  it('removes accents and capitals', () => {
    expect(fold('Árbol Œuf Forêt')).toBe('arbol œuf foret')
  })
})
