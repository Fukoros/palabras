// @vitest-environment happy-dom
import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, describe, expect, it } from 'vitest'
import type { Vocabulary } from '../data'
import { toDay } from '../learning/days'
import { answer, markKnown } from '../learning/srs'
import { emptyProgress, type Progress } from '../learning/types'
import { exportProgress } from '../storage/backup'
import { ProgressStore } from '../storage/db'
import { startApp } from './app'
import { renderSettings } from './settings'
import { AppState } from './state'
import { renderStats } from './stats'
import { renderWords } from './words'

const vocabulary: Vocabulary = {
  words: [
    { word: 'bosque', rank: 1010, meanings: [{ pos: 'Nom commun', glosses: ['Forêt, bois'] }], sentences: [] },
    { word: 'huevo', rank: 1020, meanings: [{ pos: 'Nom commun', glosses: ['Œuf'] }], sentences: [] },
    { word: 'mesa', rank: 1030, meanings: [{ pos: 'Nom commun', glosses: ['Table'] }], sentences: [] },
  ],
  sentences: {},
}

const today = toDay(new Date())

function sample(): Progress {
  let p = emptyProgress()
  p = answer(p, 'bosque', 'es-fr', true, today)
  p = answer(p, 'huevo', 'es-fr', false, today)
  p = answer(p, 'huevo', 'es-fr', false, today)
  p = markKnown(p, 'mesa', 'es-fr', today)
  return p
}

let root: HTMLElement
let store: ProgressStore

beforeEach(() => {
  document.body.innerHTML = '<div id="app"></div>'
  root = document.getElementById('app')!
  store = new ProgressStore('test', new IDBFactory())
})

const text = () => root.textContent ?? ''
const button = (start: string) =>
  [...root.querySelectorAll('button')].find((b) => b.textContent?.startsWith(start)) as HTMLButtonElement

describe('navigation', () => {
  it('has Étudier, Mots, Stats and Réglages, and shows the page of the URL', () => {
    location.hash = '#/stats'
    startApp(root, new AppState(vocabulary, store, sample()))
    expect([...root.querySelectorAll('nav a')].map((a) => a.textContent)).toEqual(['Étudier', 'Mots', 'Stats', 'Réglages'])
    expect(root.querySelector('[aria-current="page"]')!.textContent).toBe('Stats')
    expect(text()).toContain('Mots les plus ratés')
    location.hash = ''
  })
})

describe('words page', () => {
  it('lists the words met, with their meaning and status, and counts per status', () => {
    renderWords(root, new AppState(vocabulary, store, sample()))
    expect(text()).toContain('Tous (3)')
    expect(text()).toContain('En cours (1)')
    expect(text()).toContain('Appris (1)')
    expect(text()).toContain('Déjà connus (1)')
    const rows = [...root.querySelectorAll('.word-row summary')].map((s) => s.textContent)
    expect(rows).toHaveLength(3)
    expect(rows).toContain('bosqueForêt, boisAppris')
  })

  it('filters by status and searches meanings', () => {
    renderWords(root, new AppState(vocabulary, store, sample()))
    button('En cours').click()
    expect([...root.querySelectorAll('.word-row .word')].map((w) => w.textContent)).toEqual(['huevo'])
    button('Tous').click()
    const search = root.querySelector('input')!
    search.value = 'foret'
    search.dispatchEvent(new Event('input'))
    expect([...root.querySelectorAll('.word-row .word')].map((w) => w.textContent)).toEqual(['bosque'])
  })

  it('says where the words will appear before any study', () => {
    renderWords(root, new AppState(vocabulary, store, emptyProgress()))
    expect(text()).toContain('Les mots que tu étudies apparaîtront ici.')
  })
})

describe('stats page', () => {
  it('shows totals, today in the chart and the most-missed words', () => {
    renderStats(root, new AppState(vocabulary, store, sample()))
    expect([...root.querySelectorAll('.tile')].map((t) => t.textContent)).toEqual(['1appris', '1en cours', '1déjà connus'])
    expect(root.querySelectorAll('.chart-col')).toHaveLength(14)
    expect(root.querySelectorAll('.chart-bar')).toHaveLength(1)
    expect(root.querySelector('.chart-col:last-child')!.getAttribute('aria-label')).toContain('33 % (1 juste sur 3 réponses)')
    expect(root.querySelector('.missed')!.textContent).toBe('huevoŒuf2 / 2')
  })

  it('says so when there are no answers yet', () => {
    renderStats(root, new AppState(vocabulary, store, emptyProgress()))
    expect(text()).toContain('Pas encore de réponses.')
    expect(text()).toContain('Aucun mot raté')
  })
})

describe('settings page', () => {
  it('importing a backup asks first, then replaces and saves the progress', async () => {
    const state = new AppState(vocabulary, store, emptyProgress())
    let asked = ''
    const page = renderSettings(root, state, (message) => ((asked = message), true))
    await page.importFile(new Blob([exportProgress(sample())]))
    expect(asked).toBe('Remplacer ta progression actuelle (0 mot) par celle du fichier (3 mots) ?')
    expect(state.progress).toEqual(sample())
    expect(await store.load()).toEqual(sample())
    expect(text()).toContain('Sauvegarde importée : 3 mots.')
  })

  it('nothing changes when the import is cancelled', async () => {
    const state = new AppState(vocabulary, store, emptyProgress())
    const page = renderSettings(root, state, () => false)
    await page.importFile(new Blob([exportProgress(sample())]))
    expect(state.progress).toEqual(emptyProgress())
  })

  it('a wrong file shows an error and keeps the progress', async () => {
    const state = new AppState(vocabulary, store, sample())
    const page = renderSettings(root, state, () => true)
    await page.importFile(new Blob(['not a backup']))
    expect(text()).toContain("Ce fichier n'est pas une sauvegarde Palabras.")
    expect(state.progress).toEqual(sample())
  })

  it('has an Export button', () => {
    renderSettings(root, new AppState(vocabulary, store, emptyProgress()))
    expect(button('Exporter')).toBeDefined()
  })
})
