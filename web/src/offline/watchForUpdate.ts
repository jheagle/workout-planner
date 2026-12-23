/**
 * Tell when a new version of the app has been downloaded and is waiting to be used. Also looks for one each time the
 * person comes back to the page: a phone keeps a page open for days, and the browser only looks when it's opened.
 * @param registration - The app's service worker registration.
 * @param onReady - Gets the waiting version.
 * @returns A function that stops watching.
 */
export const watchForUpdate = (registration: ServiceWorkerRegistration, onReady: (waiting: ServiceWorker) => void): (() => void) => {
  const stop = new AbortController()
  const { signal } = stop
  // With no active version this is the first visit, not an update
  const check = (): void => { if (registration.waiting && registration.active) onReady(registration.waiting) }
  const followNew = (): void => { registration.installing?.addEventListener('statechange', check, { signal }) }
  check()
  followNew()
  registration.addEventListener('updatefound', followNew, { signal })
  document.addEventListener('visibilitychange', () => {
    // Offline, there is nothing to find
    if (document.visibilityState === 'visible') registration.update().catch(() => undefined)
  }, { signal })
  return () => { stop.abort() }
}
