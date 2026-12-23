/**
 * Use the version that is waiting, then reload this page to show it. What's saved on the device stays. Other open
 * pages aren't reloaded: they may have a half-filled form.
 * @param waiting - From watchForUpdate.
 * @param container - The browser's service workers, or a stand-in in tests.
 * @param reload - Reloads the page, or a stand-in in tests.
 */
export const applyUpdate = (
  waiting: Pick<ServiceWorker, 'postMessage'>,
  container: Pick<ServiceWorkerContainer, 'addEventListener'> = navigator.serviceWorker,
  reload: () => void = () => { window.location.reload() }
): void => {
  container.addEventListener('controllerchange', () => { reload() }, { once: true })
  waiting.postMessage('use this version')
}
