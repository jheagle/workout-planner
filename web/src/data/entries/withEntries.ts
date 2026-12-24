const DATABASE = 'workoutPlanner'
const STORE = 'entries'

const openDatabase = (): Promise<IDBDatabase> => new Promise((resolve, reject) => {
  const request = indexedDB.open(DATABASE, 1)
  request.onupgradeneeded = () => {
    const store = request.result.createObjectStore(STORE, { keyPath: 'order', autoIncrement: true })
    store.createIndex('_id', '_id', { unique: true })
    store.createIndex('date', 'date')
  }
  request.onsuccess = () => { resolve(request.result) }
  request.onerror = () => { reject(request.error ?? new Error("Couldn't open the entries on this device")) }
})

const finished = (transaction: IDBTransaction): Promise<void> => new Promise((resolve, reject) => {
  transaction.oncomplete = () => { resolve() }
  transaction.onabort = () => { reject(transaction.error ?? new Error("Couldn't save on this device")) }
})

/**
 * Work with the entries saved before the encrypted store (../store), in one transaction. Only moveOldEntries needs it. It resolves once the transaction is
 * finished, so what it wrote is really stored.
 * @param mode - 'readwrite' to change entries.
 * @param work - What to do with the entries. It may only wait for requests on the store it's given.
 * @returns What the work returned.
 * @throws When the browser can't store anything (no space left, say), or the work fails.
 */
export const withEntries = async <T>(mode: 'readonly' | 'readwrite', work: (store: IDBObjectStore) => Promise<T>): Promise<T> => {
  const database = await openDatabase()
  try {
    const transaction = database.transaction(STORE, mode)
    const [result] = await Promise.all([work(transaction.objectStore(STORE)), finished(transaction)])
    return result
  } finally {
    database.close()
  }
}
