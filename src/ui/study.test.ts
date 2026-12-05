// @vitest-environment happy-dom
import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Vocabulary } from '../data'
import { emptyProgress, type Progress } from '../learning/types'
import { ProgressStore } from '../storage/db'
import { AppState } from './state'
import { renderStudy } from './study'

const vocabulary: Vocabulary = {
  words: [
    {
      word: 'bosque',
      rank: 1010,
      meanings: [{ pos: 'Nom commun', glosses: ['Forêt, bois'] }],
      sentences: [[1, 8, 15]],
    },
    { word: 'huevo', rank: 1020, meanings: [{ pos: 'Nom commun', glosses: ['Œuf'] }], sentences: [] },
  ],
  sentences: { 1: ['Vivo en bosques.', 'ana', 11, "J'habite dans des forêts.", 'luc'] },
}

let root: HTMLElement
let store: ProgressStore

beforeEach(() => {
  document.body.innerHTML = '<div id="app"></div>'
  root = document.getElementById('app')!
  store = new ProgressStore('test', new IDBFactory())
})

const text = () => root.textContent ?? ''
const button = (label: string) =>
  [...root.querySelectorAll('button')].find((b) => b.textContent === label) as HTMLButtonElement
const tick = () => new Promise((resolve) => setTimeout(resolve, 10))

function reveal() {
  root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
}

describe('study screen', () => {
  it('shows the sentence with the word highlighted and hides the answer', () => {
    renderStudy(root, new AppState(vocabulary, store, emptyProgress()))
    expect(root.querySelector('.sentence')!.textContent).toBe('Vivo en bosques.')
    expect(root.querySelector('mark')!.textContent).toBe('bosques')
    expect(text()).toContain('2 restants')
    expect(text()).not.toContain('Forêt')
  })

  it('"Révéler" shows all meanings, the translation and the right/wrong buttons', () => {
    renderStudy(root, new AppState(vocabulary, store, emptyProgress()))
    reveal()
    expect(text()).toContain('Forêt, bois')
    expect(text()).toContain("J'habite dans des forêts.")
    expect(root.querySelector('.credits a')!.getAttribute('href')).toBe('https://tatoeba.org/sentences/show/1')
    expect(button('Juste')).toBeDefined()
    expect(button('Faux')).toBeDefined()
  })

  it('"Juste" saves the answer and moves to the next word, shown alone with "pas de contexte"', async () => {
    renderStudy(root, new AppState(vocabulary, store, emptyProgress()))
    reveal()
    button('Juste').click()
    await tick()
    const saved: Progress = await store.load()
    expect(saved.answers).toEqual([expect.objectContaining({ word: 'bosque', correct: true })])
    expect(root.querySelector('.lone')!.textContent).toBe('huevo')
    expect(text()).toContain('pas de contexte')
    expect(text()).toContain('1 restant')
  })

  it('a word answered "Faux" comes back before the day is over', async () => {
    renderStudy(root, new AppState(vocabulary, store, emptyProgress()))
    reveal()
    button('Faux').click()
    await tick()
    reveal()
    button('Juste').click()
    await tick()
    expect(root.querySelector('mark')!.textContent).toBe('bosques')
  })

  it('"Je connais déjà" skips the word, and an empty queue says "Fini pour aujourd’hui"', async () => {
    renderStudy(root, new AppState(vocabulary, store, emptyProgress()))
    button('Je connais déjà').click()
    await tick()
    button('Je connais déjà').click()
    await tick()
    expect(text()).toContain('Fini pour aujourd’hui')
    expect(Object.values((await store.load()).cards).every((c) => c.known)).toBe(true)
  })

  it('the keyboard J and F keys answer after revealing', async () => {
    renderStudy(root, new AppState(vocabulary, store, emptyProgress()))
    reveal()
    root.querySelector('input')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'f' }))
    await tick()
    expect((await store.load()).answers[0].correct).toBe(false)
  })
})
