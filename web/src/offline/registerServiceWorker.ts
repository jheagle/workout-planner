/**
 * Let the app open with no connection, from its second visit on. Only built pages have a service worker (sw.js): the
 * dev server's files change all the time. The app works without it, so a failure is only logged.
 * @param base - The folder the app is served from, with a slash at the end.
 * @param container - The browser's service workers, or a stand-in in tests. Without HTTPS there are none, which counts
 *   as a failure.
 * @returns The registration, or nothing when it failed.
 */
export const registerServiceWorker = async (
  base: string,
  container: Pick<ServiceWorkerContainer, 'register'> = navigator.serviceWorker
): Promise<ServiceWorkerRegistration | undefined> => {
  try {
    return await container.register(`${base}sw.js`)
  } catch (error) {
    console.warn("The app won't open without a connection:", error)
    return undefined
  }
}
