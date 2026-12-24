const DATABASE = 'userData'

const openDatabase = (): Promise<IDBDatabase> => new Promise((resolve, reject) => {
  const request = indexedDB.open(DATABASE, 1)
  request.onupgradeneeded = () => {
    request.result.createObjectStore('changes', { keyPath: ['device', 'number'] })
    // One record each, always under the key 'this'
    request.result.createObjectStore('snapshot')
    request.result.createObjectStore('device')
  }
  request.onsuccess = () => { resolve(request.result) }
  request.onerror = () => { reject(request.error ?? new Error("Couldn't open the data on this device")) }
})

const finished = (transaction: IDBTransaction): Promise<void> => new Promise((resolve, reject) => {
  transaction.oncomplete = () => { resolve() }
  transaction.onabort = () => { reject(transaction.error ?? new Error("Couldn't save on this device")) }
})

/**
 * Work with the encrypted data in one transaction: all of it happens, or none.
 * @param mode - 'readwrite' to change something.
 * @param work - What to do. It may only wait for requests in this transaction: encrypt and hash before it starts.
 * @returns What the work returned, once everything it wrote is stored.
 * @throws When the browser can't store it, or the work fails.
 */
export const withStore = async <T>(
  mode: 'readonly' | 'readwrite',
  work: (transaction: IDBTransaction) => Promise<T>
): Promise<T> => {
  const database = await openDatabase()
  try {
    // strict: wait for the disk, not only the system's memory. A set logged just before the battery dies is kept
    const transaction = database.transaction(['changes', 'snapshot', 'device'], mode, { durability: 'strict' })
    const done = finished(transaction)
    // When the work fails, its own error is the one to show
    done.catch(() => undefined)
    try {
      const result = await work(transaction)
      await done
      return result
    } catch (error) {
      try { transaction.abort() } catch { /* It had already stopped */ }
      throw error
    }
  } finally {
    database.close()
  }
}
