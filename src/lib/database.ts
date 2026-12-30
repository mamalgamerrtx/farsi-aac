// A small door to the browser's own database (IndexedDB), on this device only.
// Photos and recordings are in one database and downloaded voices in another, so
// that nothing done to the voices can ever touch what the person made.

type Work<T> = (store: IDBObjectStore) => IDBRequest<T>
export type Use = <T>(mode: IDBTransactionMode, work: Work<T>) => Promise<T>

export function database(name: string, storeName: string): Use {
  let opened: Promise<IDBDatabase> | undefined

  function open(): Promise<IDBDatabase> {
    opened ??= new Promise<IDBDatabase>((done, fail) => {
      const request = indexedDB.open(name, 1)
      request.onupgradeneeded = () => request.result.createObjectStore(storeName)
      request.onsuccess = () => {
        // The browser can close it at any time. The next use opens it again.
        request.result.onclose = () => (opened = undefined)
        done(request.result)
      }
      request.onerror = () => fail(request.error)
    })
    // Try again next time, rather than remember a failure.
    opened.catch(() => (opened = undefined))
    return opened
  }

  /** Waits for the whole transaction, so "saved" means it is really on the disk. */
  return async (mode, work) => {
    const transaction = (await open()).transaction(storeName, mode)
    const request = work(transaction.objectStore(storeName))
    return new Promise((done, fail) => {
      transaction.oncomplete = () => done(request.result)
      transaction.onerror = transaction.onabort = () => fail(transaction.error)
    })
  }
}
