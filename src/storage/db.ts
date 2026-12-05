// Keeps progress on the device, in IndexedDB.

import { emptyProgress, type Progress } from '../learning/types'

const STORE = 'progress'
const KEY = 'main'

function promisify<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

/** Progress saved as one record in an IndexedDB database. */
export class ProgressStore {
  private db?: Promise<IDBDatabase>
  private readonly name: string
  private readonly factory: IDBFactory

  constructor(name = 'palabras', factory: IDBFactory = indexedDB) {
    this.name = name
    this.factory = factory
  }

  private open(): Promise<IDBDatabase> {
    this.db ??= new Promise((resolve, reject) => {
      const request = this.factory.open(this.name, 1)
      request.onupgradeneeded = () => request.result.createObjectStore(STORE)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    return this.db
  }

  /** The saved progress, or empty progress on first use. */
  async load(): Promise<Progress> {
    const db = await this.open()
    const saved = await promisify(db.transaction(STORE).objectStore(STORE).get(KEY))
    return (saved as Progress | undefined) ?? emptyProgress()
  }

  async save(progress: Progress): Promise<void> {
    const db = await this.open()
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put(progress, KEY)
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    })
  }

  close(): void {
    void this.db?.then((db) => db.close())
    this.db = undefined
  }
}

/**
 * Asks the browser not to delete our data when the device runs low on space.
 * Returns true if the data is protected. The browser may say no; the app still works.
 */
export async function requestPersistence(
  storage: Pick<StorageManager, 'persist' | 'persisted'> | undefined = globalThis.navigator?.storage,
): Promise<boolean> {
  if (!storage?.persist) return false
  try {
    if (await storage.persisted()) return true
    return await storage.persist()
  } catch {
    return false
  }
}
