import { describe, expect, it } from 'vitest'
import { serviceWorkerSource } from './service-worker.ts'

describe('service worker', () => {
  const source = serviceWorkerSource(['index.html', 'assets/index-abc.js', 'assets/words-def.json', 'sw.js'], '123abc')

  it('keeps every built file and the start page on the device', () => {
    for (const file of ['./', './index.html', './assets/index-abc.js', './assets/words-def.json']) {
      expect(source).toContain(`"${file}"`)
    }
  })

  it('does not try to keep itself', () => {
    expect(source).not.toContain('"./sw.js"')
  })

  it('names its cache after the build, so a new build replaces the old files', () => {
    expect(source).toContain("const CACHE = 'palabras-123abc'")
  })
})
