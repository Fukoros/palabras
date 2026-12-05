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

// Keep the app on the device so it opens offline (only in the built site, not with `npm run dev`).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch((error: unknown) => console.error(error))
}

main().catch((error: unknown) => {
  console.error(error)
  app.replaceChildren(h('p', { class: 'error' }, 'Impossible de démarrer Palabras. Recharge la page pour réessayer.'))
})
