import { forgetTabKey, isSharedComputer, tellTabsGone } from '../shared/tabKey'
import { forgetStore } from './userStore'

/** The encrypted store, and the one from before it (../entries/withEntries). */
const DATABASES = ['userData', 'workoutPlanner']
/** The app's own names in the browser's storage. The site's address may be shared with other apps, so nothing else goes. */
const isOurs = (key: string): boolean => key === 'lastBackup' || key.startsWith('workoutPlanner.')

const deleteDatabase = (name: string): Promise<void> => new Promise((resolve, reject) => {
  const request = indexedDB.deleteDatabase(name)
  // Another tab that is saving right now only makes it wait
  request.onsuccess = () => { resolve() }
  request.onerror = () => { reject(request.error ?? new Error("Couldn't delete the data on this device")) }
})

/**
 * Delete everything the user has on this device, with its keys and settings: it can't be undone. The app itself stays.
 * Load the page again after it, since the old data may still be on the screen.
 * @throws When the browser can't delete it. Trying again is safe.
 */
export const deleteAllData = async (): Promise<void> => {
  for (const name of DATABASES) await deleteDatabase(name)
  forgetStore()
  const isShared = isSharedComputer()
  forgetTabKey()
  if (isShared) tellTabsGone()
  try {
    Object.keys(window.localStorage).filter(isOurs).forEach(key => { window.localStorage.removeItem(key) })
  } catch {
    // Storage is turned off, so there's nothing in it
  }
}
