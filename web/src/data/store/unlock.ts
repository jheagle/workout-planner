import { requestResult } from '../entries/requestResult'
import { newDevice } from './newDevice'
import { readDevice } from './readDevice'
import { unwrapDataKey } from './unwrapDataKey'
import { withStore } from './withStore'
import type { Unlocked } from './types'

/**
 * This device's id and data key. The first time, it makes them.
 * @throws When there is data but no key to open it with, rather than start again over it.
 */
export const unlock = async (): Promise<Unlocked> => {
  let stored = await withStore('readonly', readDevice)
  if (!stored) {
    const lock = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['wrapKey', 'unwrapKey'])
    const made = { ...await newDevice(lock), lock }
    stored = await withStore('readwrite', async transaction => {
      // Another tab may have been first
      const found = await readDevice(transaction)
      if (found) return found
      const [changes, snapshots] = await Promise.all([
        requestResult(transaction.objectStore('changes').count()),
        requestResult(transaction.objectStore('snapshot').count())
      ])
      if (changes + snapshots > 0) throw new Error('The key to the data on this device is gone')
      await requestResult(transaction.objectStore('device').add(made, 'this'))
      return made
    })
  }
  return { device: stored.device, key: await unwrapDataKey(stored) }
}
