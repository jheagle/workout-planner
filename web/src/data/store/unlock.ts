import { requestResult } from '../entries/requestResult'
import { readDevice } from './readDevice'
import { unwrapDataKey } from './unwrapDataKey'
import { withStore } from './withStore'
import { wrapDataKey } from './wrapDataKey'
import type { StoredDevice, Unlocked } from './types'

const AES = { name: 'AES-GCM', length: 256 }

const newDevice = async (): Promise<StoredDevice> => {
  const [lock, dataKey] = await Promise.all([
    crypto.subtle.generateKey(AES, false, ['wrapKey', 'unwrapKey']),
    crypto.subtle.generateKey(AES, true, ['encrypt', 'decrypt'])
  ])
  return { device: crypto.randomUUID(), last: 0, lock, dataKey: await wrapDataKey(dataKey, lock) }
}

/**
 * This device's id and data key. The first time, it makes them.
 * @throws When there is data but no key to open it with, rather than start again over it.
 */
export const unlock = async (): Promise<Unlocked> => {
  let stored = await withStore('readonly', readDevice)
  if (!stored) {
    const made = await newDevice()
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
