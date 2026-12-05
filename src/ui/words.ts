// "Mots": every word you have met, with its meanings, searchable.

import { vocabularyList, type WordStatus } from '../study/vocabulary'
import { h } from './dom'
import { formatDay } from './format'
import { DIRECTION, meaningsList, plural, type AppState } from './state'

export const STATUS_LABELS: Record<WordStatus, string> = {
  learning: 'En cours',
  learned: 'Appris',
  known: 'Déjà connu',
}

const FILTERS: { label: string; status?: WordStatus }[] = [
  { label: 'Tous' },
  { label: 'En cours', status: 'learning' },
  { label: 'Appris', status: 'learned' },
  { label: 'Déjà connus', status: 'known' },
]

export function renderWords(root: HTMLElement, state: AppState) {
  let status: WordStatus | undefined
  const search = h('input', { type: 'search', placeholder: 'Chercher un mot ou un sens', lang: 'fr' })
  search.setAttribute('aria-label', 'Chercher')
  const filters = h('div', { class: 'chips' })
  const list = h('div', { class: 'word-list' })
  const count = h('p', { class: 'muted small' })

  function update() {
    const all = vocabularyList(state.progress, state.vocabulary.words, DIRECTION)
    filters.replaceChildren(
      ...FILTERS.map((f) => {
        const n = f.status ? all.filter((r) => r.status === f.status).length : all.length
        const chip = h('button', { type: 'button', class: f.status === status ? 'chip active' : 'chip' }, `${f.label} (${n})`)
        chip.setAttribute('aria-pressed', String(f.status === status))
        chip.onclick = () => {
          status = f.status
          update()
        }
        return chip
      }),
    )

    const rows = vocabularyList(state.progress, state.vocabulary.words, DIRECTION, { status, query: search.value })
    count.textContent = all.length === 0 ? '' : plural(rows.length, 'mot')
    list.replaceChildren(
      ...(all.length === 0
        ? [h('p', { class: 'muted center' }, 'Les mots que tu étudies apparaîtront ici.')]
        : rows.length === 0
          ? [h('p', { class: 'muted center' }, 'Aucun mot trouvé.')]
          : rows.map(({ word, card, status }) =>
              h(
                'details',
                { class: 'word-row' },
                h(
                  'summary',
                  {},
                  h('span', { class: 'word', lang: 'es' }, word.word),
                  h('span', { class: 'gloss' }, word.meanings[0]?.glosses[0] ?? ''),
                  h('span', { class: `badge ${status}` }, STATUS_LABELS[status]),
                ),
                meaningsList(word),
                h(
                  'p',
                  { class: 'muted small' },
                  status === 'known'
                    ? 'Retiré des révisions.'
                    : `Prochaine révision : ${formatDay(card.due)}` + (card.lapses ? ` · raté ${plural(card.lapses, 'fois', 'fois')}` : ''),
                ),
              ),
            )),
    )
  }

  search.oninput = update
  update()
  root.replaceChildren(h('section', {}, search, filters, count, list))
}
