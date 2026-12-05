import './style.css'
import { loadVocabulary } from './data'
import { ProgressStore, requestPersistence } from './storage/db'
import { startApp } from './ui/app'
import { h } from './ui/dom'
import { AppState } from './ui/state'

const app = document.querySelector<HTMLDivElement>('#app')!

async function main() {
  app.replaceChildren(h('p', { class: 'muted center' }, 'Chargement…'))
  const store = new ProgressStore()
  const [vocabulary, progress] = await Promise.all([loadVocabulary(), store.load()])
  const state = new AppState(vocabulary, store, progress)
  startApp(app, state)
  state.persisted = await requestPersistence()
}

main().catch((error: unknown) => {
  console.error(error)
  app.replaceChildren(h('p', { class: 'error' }, 'Impossible de démarrer Palabras. Recharge la page pour réessayer.'))
})
