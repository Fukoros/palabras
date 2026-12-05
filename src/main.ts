import './style.css'
import { loadVocabulary } from './data'
import { ProgressStore, requestPersistence } from './storage/db'
import { h } from './ui/dom'
import { startStudy } from './ui/study'

const app = document.querySelector<HTMLDivElement>('#app')!

async function main() {
  app.replaceChildren(h('p', { class: 'muted center' }, 'Chargement…'))
  const store = new ProgressStore()
  const [vocabulary, progress] = await Promise.all([loadVocabulary(), store.load()])
  void requestPersistence()
  startStudy(app, vocabulary, store, progress)
}

main().catch((error: unknown) => {
  console.error(error)
  app.replaceChildren(h('p', { class: 'error' }, 'Impossible de démarrer Palabras. Recharge la page pour réessayer.'))
})
