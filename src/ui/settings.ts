// "Réglages": backup export / import, storage status, credits.

import { toDay } from '../learning/days'
import { BackupError, downloadBackup, readBackup } from '../storage/backup'
import { h } from './dom'
import { plural, type AppState } from './state'

export function renderSettings(root: HTMLElement, state: AppState, confirmImport: (message: string) => boolean = (m) => confirm(m)) {
  const message = h('p', { class: 'message', role: 'status' })
  const say = (text: string, isError = false) => {
    message.textContent = text
    message.classList.toggle('error', isError)
  }

  const exportButton = h('button', { type: 'button', class: 'primary' }, 'Exporter')
  exportButton.onclick = () => {
    downloadBackup(state.progress, toDay(new Date()))
    say('Sauvegarde téléchargée.')
  }

  const fileInput = h('input', { type: 'file', accept: '.json,application/json', class: 'visually-hidden' })
  const importButton = h('button', { type: 'button' }, 'Importer…')
  importButton.onclick = () => fileInput.click()
  fileInput.onchange = async () => {
    const file = fileInput.files?.[0]
    fileInput.value = ''
    if (file) await importFile(file)
  }

  async function importFile(file: Blob) {
    try {
      const imported = await readBackup(file)
      const now = Object.keys(state.progress.cards).length
      const then = Object.keys(imported.cards).length
      if (!confirmImport(`Remplacer ta progression actuelle (${plural(now, 'mot')}) par celle du fichier (${plural(then, 'mot')}) ?`)) return
      await state.save(imported)
      say(`Sauvegarde importée : ${plural(then, 'mot')}.`)
    } catch (error) {
      say(error instanceof BackupError ? error.message : 'Impossible de lire ce fichier.', true)
    }
  }

  root.replaceChildren(
    h(
      'section',
      { class: 'card' },
      h('h2', {}, 'Sauvegarde'),
      h(
        'p',
        {},
        'Ta progression est gardée seulement sur cet appareil. Exporte-la dans un fichier pour la garder ailleurs ou la passer sur un autre appareil.',
      ),
      h('div', { class: 'button-row' }, exportButton, importButton, fileInput),
      h('p', { class: 'muted small' }, 'Importer remplace la progression actuelle.'),
      message,
    ),
    h(
      'section',
      { class: 'card' },
      h('h2', {}, 'Stockage'),
      h(
        'p',
        {},
        state.persisted
          ? 'Ton navigateur s’est engagé à garder tes données.'
          : 'Ton navigateur peut effacer tes données s’il manque de place. Pense à exporter de temps en temps.',
      ),
    ),
    h(
      'section',
      { class: 'card' },
      h('h2', {}, 'À propos'),
      h(
        'p',
        { class: 'small' },
        'Sens des mots : ',
        link('https://fr.wiktionary.org', 'Wiktionnaire'),
        ' (CC BY-SA 4.0). Phrases : ',
        link('https://tatoeba.org', 'Tatoeba'),
        ' (CC BY 2.0 FR). Fréquences : ',
        link('https://github.com/hermitdave/FrequencyWords', 'FrequencyWords'),
        ' (CC BY-SA 4.0). Code : ',
        link('https://github.com/Fukoros/palabras', 'GitHub'),
        ' (MIT).',
      ),
    ),
  )

  return { importFile }
}

function link(href: string, text: string) {
  return h('a', { href, target: '_blank', rel: 'noopener' }, text)
}
