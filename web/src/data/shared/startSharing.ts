import { requestResult } from '../entries/requestResult'
import { newDevice } from '../store/newDevice'
import { forgetStore } from '../store/userStore'
import { withStore } from '../store/withStore'
import { toBase64 } from '../sync/toBase64'
import { hasOwnData } from './hasOwnData'
import { forgetTabKey, holdTabKey, isSharedComputer, readTabKey, tabLock } from './tabKey'

/**
 * From now on, others use this computer: what's logged here can only be read while the app is open (tabKey). On one that
 * is shared already, it only starts the time again.
 * @returns False when there are workouts here already. They'd be deleted with the user's own, so nothing has changed.
 * @throws When the browser can't store it. Then nothing has changed either.
 */
export const startSharing = async (): Promise<boolean> => {
  const old = isSharedComputer() ? readTabKey() : undefined
  if (old) {
    await holdTabKey({ ...old, since: Date.now() })
    return true
  }
  if (await withStore('readonly', hasOwnData)) return false
  try {
    await holdTabKey({ bytes: toBase64(crypto.getRandomValues(new Uint8Array(32))), since: Date.now() })
    const lock = tabLock()
    if (!lock) throw new Error('Another tab deleted everything meanwhile')
    const device = await newDevice(lock)
    const isDone = await withStore('readwrite', async transaction => {
      if (await hasOwnData(transaction)) return false
      await requestResult(transaction.objectStore('device').put(device, 'this'))
      return true
    })
    if (isDone) forgetStore()
    else forgetTabKey()
    return isDone
  } catch (error) {
    forgetTabKey()
    throw error
  }
}
