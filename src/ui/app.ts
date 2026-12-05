// The app shell: header with navigation, and one page at a time chosen by the URL hash.

import { h } from './dom'
import { renderSettings } from './settings'
import type { AppState } from './state'
import { renderStats } from './stats'
import { renderStudy } from './study'
import { renderWords } from './words'

const PAGES = [
  { hash: '#/', label: 'Étudier', render: renderStudy },
  { hash: '#/mots', label: 'Mots', render: renderWords },
  { hash: '#/stats', label: 'Stats', render: renderStats },
  { hash: '#/reglages', label: 'Réglages', render: renderSettings },
]

export function startApp(root: HTMLElement, state: AppState) {
  const nav = h('nav', {})
  const main = h('main', {})
  root.replaceChildren(h('header', {}, h('h1', {}, 'Palabras'), nav), main)

  function show() {
    const page = PAGES.find((p) => p.hash === location.hash) ?? PAGES[0]
    nav.replaceChildren(
      ...PAGES.map((p) => {
        const a = h('a', { href: p.hash }, p.label)
        if (p === page) a.setAttribute('aria-current', 'page')
        return a
      }),
    )
    page.render(main, state)
  }

  window.addEventListener('hashchange', show)
  show()
}
