/**
 * An IndexedDB request as a promise.
 * @param request - The request to wait for.
 * @returns The request's result.
 */
export const requestResult = <T>(request: IDBRequest<T>): Promise<T> => new Promise((resolve, reject) => {
  request.onsuccess = () => { resolve(request.result) }
  request.onerror = () => { reject(request.error ?? new Error('The IndexedDB request failed')) }
})
