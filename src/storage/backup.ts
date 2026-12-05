// Export progress to a file and import it back.

import type { Answer, Card, Day, Progress } from '../learning/types'

const FORMAT = 'palabras-backup'
const VERSION = 1

interface BackupFile {
  format: typeof FORMAT
  version: number
  exportedAt: string
  progress: Progress
}

/** The text of a backup file. */
export function exportProgress(progress: Progress, now: Date = new Date()): string {
  const file: BackupFile = { format: FORMAT, version: VERSION, exportedAt: now.toISOString(), progress }
  return JSON.stringify(file)
}

/** "palabras-2026-12-05.json" */
export function backupFileName(day: Day): string {
  return `palabras-${day}.json`
}

/** Raised when a file is not a valid backup. The message is shown to the learner. */
export class BackupError extends Error {}

/**
 * Reads a backup file. The result replaces the current progress.
 * Throws BackupError, with a message in French, if the file is not a Palabras backup.
 */
export function importProgress(text: string): Progress {
  let file: unknown
  try {
    file = JSON.parse(text)
  } catch {
    throw new BackupError("Ce fichier n'est pas une sauvegarde Palabras.")
  }
  if (!isObject(file) || file.format !== FORMAT) throw new BackupError("Ce fichier n'est pas une sauvegarde Palabras.")
  if (typeof file.version !== 'number' || file.version > VERSION) {
    throw new BackupError('Cette sauvegarde vient d’une version plus récente de Palabras.')
  }
  const progress = file.progress
  if (
    !isObject(progress) ||
    !isObject(progress.cards) ||
    !Object.values(progress.cards).every(isCard) ||
    !Array.isArray(progress.answers) ||
    !progress.answers.every(isAnswer)
  ) {
    throw new BackupError('Cette sauvegarde est abîmée et ne peut pas être lue.')
  }
  return { cards: progress.cards as Record<string, Card>, answers: progress.answers as Answer[] }
}

/** Opens the browser's "save file" for a backup. */
export function downloadBackup(progress: Progress, day: Day): void {
  const blob = new Blob([exportProgress(progress)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = backupFileName(day)
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Reads a backup file chosen by the learner. */
export async function readBackup(file: Blob): Promise<Progress> {
  return importProgress(await file.text())
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const isDay = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
const isDirection = (v: unknown) => v === 'es-fr' || v === 'fr-es'
const isOptional = (v: unknown, check: (v: unknown) => boolean) => v === undefined || check(v)

function isCard(value: unknown): boolean {
  return (
    isObject(value) &&
    typeof value.word === 'string' &&
    isDirection(value.direction) &&
    isDay(value.introduced) &&
    isDay(value.due) &&
    typeof value.interval === 'number' &&
    typeof value.ease === 'number' &&
    typeof value.lapses === 'number' &&
    isOptional(value.lastAnswered, isDay) &&
    isOptional(value.lastSentenceId, (v) => typeof v === 'number') &&
    isOptional(value.known, (v) => typeof v === 'boolean')
  )
}

function isAnswer(value: unknown): boolean {
  return (
    isObject(value) &&
    typeof value.word === 'string' &&
    isDirection(value.direction) &&
    isDay(value.day) &&
    typeof value.correct === 'boolean'
  )
}
