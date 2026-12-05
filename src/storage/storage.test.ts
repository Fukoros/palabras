import { IDBFactory } from 'fake-indexeddb'
import { describe, expect, it } from 'vitest'
import { answer, markKnown } from '../learning/srs'
import { emptyProgress, type Progress } from '../learning/types'
import { BackupError, backupFileName, exportProgress, importProgress, readBackup } from './backup'
import { ProgressStore, requestPersistence } from './db'

/** Some progress over three days, with right and wrong answers and a known word. */
function sampleProgress(): Progress {
  let p = emptyProgress()
  p = answer(p, 'bosque', 'es-fr', true, '2026-12-01', 867019)
  p = answer(p, 'huevo', 'es-fr', false, '2026-12-01')
  p = answer(p, 'huevo', 'es-fr', true, '2026-12-02', 42)
  p = markKnown(p, 'mesa', 'es-fr', '2026-12-03')
  return p
}

describe('saving on the device', () => {
  it('starts with empty progress', async () => {
    const store = new ProgressStore('test', new IDBFactory())
    expect(await store.load()).toEqual(emptyProgress())
  })

  it('gives back the saved progress, also after reopening', async () => {
    const factory = new IDBFactory()
    const store = new ProgressStore('test', factory)
    await store.save(sampleProgress())
    expect(await store.load()).toEqual(sampleProgress())
    store.close()
    expect(await new ProgressStore('test', factory).load()).toEqual(sampleProgress())
  })

  it('a new save replaces the previous one', async () => {
    const store = new ProgressStore('test', new IDBFactory())
    await store.save(sampleProgress())
    await store.save(emptyProgress())
    expect(await store.load()).toEqual(emptyProgress())
  })
})

describe('asking the browser to keep the data', () => {
  it('asks when the data is not protected yet', async () => {
    let asked = false
    const storage = { persisted: async () => false, persist: async () => (asked = true) }
    expect(await requestPersistence(storage)).toBe(true)
    expect(asked).toBe(true)
  })

  it('does not ask again when already protected', async () => {
    const storage = { persisted: async () => true, persist: async () => expect.fail('asked again') }
    expect(await requestPersistence(storage)).toBe(true)
  })

  it('carries on when the browser says no or has no such feature', async () => {
    expect(await requestPersistence({ persisted: async () => false, persist: async () => false })).toBe(false)
    expect(await requestPersistence(undefined)).toBe(false)
  })
})

describe('export and import', () => {
  it('export → import gives back the same progress', () => {
    expect(importProgress(exportProgress(sampleProgress()))).toEqual(sampleProgress())
  })

  it('export → import through a file gives back the same progress', async () => {
    const file = new Blob([exportProgress(sampleProgress())])
    expect(await readBackup(file)).toEqual(sampleProgress())
  })

  it('progress saved, exported, imported on another device and saved there stays the same', async () => {
    const phone = new ProgressStore('test', new IDBFactory())
    await phone.save(sampleProgress())
    const text = exportProgress(await phone.load())
    const pc = new ProgressStore('test', new IDBFactory())
    await pc.save(importProgress(text))
    expect(await pc.load()).toEqual(sampleProgress())
  })

  it('the file name carries the day', () => {
    expect(backupFileName('2026-12-05')).toBe('palabras-2026-12-05.json')
  })

  it('refuses files that are not a Palabras backup', () => {
    expect(() => importProgress('hello')).toThrow(BackupError)
    expect(() => importProgress('{"some": "json"}')).toThrow("n'est pas une sauvegarde Palabras")
  })

  it('refuses a backup from a newer version of the app', () => {
    const text = JSON.stringify({ format: 'palabras-backup', version: 99, progress: emptyProgress() })
    expect(() => importProgress(text)).toThrow('version plus récente')
  })

  it('refuses a damaged backup', () => {
    const file = JSON.parse(exportProgress(sampleProgress()))
    file.progress.cards['es-fr:bosque'].due = 'tomorrow'
    expect(() => importProgress(JSON.stringify(file))).toThrow('abîmée')
  })
})
