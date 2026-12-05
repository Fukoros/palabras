// The study screen: sentence → type the meaning → reveal → right or wrong.

import type { Vocabulary } from '../data'
import { toDay } from '../learning/days'
import { answer, markKnown } from '../learning/srs'
import { totals } from '../learning/stats'
import type { Day, Direction, Progress } from '../learning/types'
import type { ProgressStore } from '../storage/db'
import { nextPrompt, type Prompt } from '../study/prompt'
import { h } from './dom'

const DIRECTION: Direction = 'es-fr'

export function startStudy(root: HTMLElement, vocabulary: Vocabulary, store: ProgressStore, initial: Progress) {
  let progress = initial
  let saving = false

  /** Saves the new progress and moves on. Ignores double clicks while saving. */
  async function update(next: Progress) {
    if (saving) return
    saving = true
    try {
      progress = next
      await store.save(progress)
    } finally {
      saving = false
    }
    showNext()
  }

  function showNext() {
    const today = toDay(new Date())
    const prompt = nextPrompt(progress, vocabulary, DIRECTION, today)
    root.replaceChildren(prompt ? askView(prompt, today) : doneView())
  }

  function askView(prompt: Prompt, today: Day) {
    const { word, sentence } = prompt
    const input = h('input', {
      type: 'text',
      placeholder: 'Sens en français',
      autocomplete: 'off',
      autocapitalize: 'off',
      spellcheck: false,
      lang: 'fr',
    })
    input.setAttribute('aria-label', 'Ta réponse')
    const reveal = h('button', { type: 'submit', class: 'primary' }, 'Révéler')
    const form = h('form', { class: 'answer-row' }, input, reveal)
    const known = h('button', { type: 'button', class: 'link' }, 'Je connais déjà')
    const result = h('div', { class: 'reveal' })

    known.onclick = () => update(markKnown(progress, word.word, DIRECTION, today))

    form.onsubmit = (event) => {
      event.preventDefault()
      input.readOnly = true
      reveal.remove()
      const right = h('button', { type: 'button', class: 'right' }, 'Juste')
      const wrong = h('button', { type: 'button', class: 'wrong' }, 'Faux')
      right.onclick = () => update(answer(progress, word.word, DIRECTION, true, today, sentence?.id))
      wrong.onclick = () => update(answer(progress, word.word, DIRECTION, false, today, sentence?.id))
      result.replaceChildren(h(
        'div',
        {},
        h('h2', { lang: 'es' }, word.word),
        h(
          'dl',
          { class: 'meanings' },
          ...word.meanings.flatMap((m) => [
            h('dt', {}, m.pos),
            h('dd', {}, h('ul', {}, ...m.glosses.map((g) => h('li', {}, g)))),
          ]),
        ),
        sentence && h('p', { class: 'translation' }, sentence.french.text),
        sentence && credits(sentence.id, sentence.author, sentence.french.id, sentence.french.author),
        h('div', { class: 'judge' }, wrong, right),
      ))
      // On a keyboard: J for "Juste", F for "Faux".
      input.onkeydown = (e) => {
        if (e.key === 'j' || e.key === 'J') right.click()
        if (e.key === 'f' || e.key === 'F') wrong.click()
      }
    }

    const card = h(
      'section',
      { class: 'card' },
      h('p', { class: 'tag' }, prompt.card ? 'Révision' : 'Nouveau mot'),
      sentence
        ? h('p', { class: 'sentence', lang: 'es' }, sentence.before, h('mark', {}, sentence.form), sentence.after)
        : h('div', {}, h('p', { class: 'lone', lang: 'es' }, word.word), h('p', { class: 'no-context' }, 'pas de contexte')),
      form,
      result,
    )

    queueMicrotask(() => input.focus())
    return h('div', {}, header(`${prompt.remaining} restant${prompt.remaining > 1 ? 's' : ''}`), card, h('p', { class: 'center' }, known))
  }

  function doneView() {
    const t = totals(progress)
    return h(
      'div',
      {},
      header(''),
      h(
        'section',
        { class: 'card done' },
        h('h2', {}, 'Fini pour aujourd’hui !'),
        h('p', {}, 'Reviens demain pour de nouveaux mots et tes révisions.'),
        h('p', { class: 'muted' }, `${t.learned} mot${t.learned > 1 ? 's' : ''} appris au total.`),
      ),
    )
  }

  showNext()
}

function header(status: string) {
  return h('header', {}, h('h1', {}, 'Palabras'), h('span', { class: 'muted' }, status))
}

/** Tatoeba asks for attribution: link both sentences and name their authors. */
function credits(esId: number, esAuthor: string | null, frId: number, frAuthor: string | null) {
  const link = (id: number, author: string | null) =>
    h('a', { href: `https://tatoeba.org/sentences/show/${id}`, target: '_blank', rel: 'noopener' }, `#${id}${author ? ` (${author})` : ''}`)
  return h('p', { class: 'credits' }, 'Tatoeba ', link(esId, esAuthor), ' · ', link(frId, frAuthor))
}
