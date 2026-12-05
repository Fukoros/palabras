// "Stats": totals, success rate per day, most-missed words.

import { toDay } from '../learning/days'
import { mostMissed, recentDays, successByDay, totals, type DayResult } from '../learning/stats'
import type { Day } from '../learning/types'
import { h } from './dom'
import { formatDay, formatPercent } from './format'
import { plural, type AppState } from './state'

const CHART_DAYS = 14

export function renderStats(root: HTMLElement, state: AppState) {
  const t = totals(state.progress)
  const missed = mostMissed(state.progress, 10)
  const allDays = successByDay(state.progress)

  root.replaceChildren(
    h(
      'div',
      { class: 'tiles' },
      tile(t.learned, 'appris'),
      tile(t.learning, 'en cours'),
      tile(t.alreadyKnown, 'déjà connus'),
    ),
    h(
      'section',
      { class: 'card' },
      h('h2', {}, 'Réussite par jour'),
      allDays.length === 0
        ? h('p', { class: 'muted' }, 'Pas encore de réponses.')
        : h('div', {}, chart(recentDays(state.progress, toDay(new Date()), CHART_DAYS)), table(allDays)),
    ),
    h(
      'section',
      { class: 'card' },
      h('h2', {}, 'Mots les plus ratés'),
      missed.length === 0
        ? h('p', { class: 'muted' }, 'Aucun mot raté pour l’instant.')
        : h(
            'ol',
            { class: 'missed' },
            ...missed.map((m) =>
              h(
                'li',
                {},
                h('span', { class: 'word', lang: 'es' }, m.word),
                h('span', { class: 'gloss' }, state.wordsByName.get(m.word)?.meanings[0]?.glosses[0] ?? ''),
                h('span', { class: 'muted small' }, `${m.wrong} / ${m.total}`),
              ),
            ),
          ),
      missed.length > 0 && h('p', { class: 'muted small' }, 'Nombre de fois raté / nombre de réponses.'),
    ),
  )
}

function tile(value: number, label: string) {
  return h('div', { class: 'tile' }, h('strong', {}, String(value)), h('span', { class: 'muted' }, label))
}

/** Bars of the success rate for the last days. Tap or hover a bar to see its numbers. */
function chart(days: { day: Day; result?: DayResult }[]) {
  const caption = h('p', { class: 'chart-caption muted small' }, `${CHART_DAYS} derniers jours · touche une barre pour le détail`)
  const describe = (day: Day, r?: DayResult) =>
    r ? `${formatDay(day)} : ${formatPercent(r.rate)} (${r.right} juste sur ${plural(r.total, 'réponse')})` : `${formatDay(day)} : pas de réponse`

  const columns = days.map(({ day, result }) => {
    const column = h(
      'button',
      { type: 'button', class: 'chart-col' },
      h('span', { class: 'chart-track' }, result && h('span', { class: 'chart-bar' })),
      h('span', { class: 'chart-label' }, String(Number(day.slice(8)))),
    )
    const bar = column.querySelector<HTMLElement>('.chart-bar')
    if (bar && result) bar.style.height = `${Math.max(result.rate * 100, 1.5)}%`
    column.setAttribute('aria-label', describe(day, result))
    column.title = describe(day, result)
    const show = () => {
      caption.textContent = describe(day, result)
      for (const c of columns) c.classList.toggle('selected', c === column)
    }
    column.onclick = show
    column.onmouseenter = show
    column.onfocus = show
    return column
  })

  return h(
    'figure',
    { class: 'chart' },
    h('div', { class: 'chart-plot' }, h('span', { class: 'chart-grid top' }, '100 %'), h('span', { class: 'chart-grid mid' }, '50 %'), ...columns),
    caption,
  )
}

/** The same numbers as a table, for every day. */
function table(days: DayResult[]) {
  return h(
    'details',
    { class: 'table-view' },
    h('summary', {}, 'Voir le tableau'),
    h(
      'table',
      {},
      h('thead', {}, h('tr', {}, h('th', {}, 'Jour'), h('th', {}, 'Juste'), h('th', {}, 'Réponses'), h('th', {}, 'Réussite'))),
      h(
        'tbody',
        {},
        ...[...days]
          .reverse()
          .map((d) =>
            h('tr', {}, h('td', {}, formatDay(d.day)), h('td', {}, String(d.right)), h('td', {}, String(d.total)), h('td', {}, formatPercent(d.rate))),
          ),
      ),
    ),
  )
}
