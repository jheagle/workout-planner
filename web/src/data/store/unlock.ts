import { requestResult } from '../entries/requestResult'
import { labels } from './labels'
import { withStore } from './withStore'
import type { StoredDevice, Unlocked } from './types'

const AES = { name: 'AES-GCM', length: 256 }

const wrapping = (iv: Uint8Array<ArrayBuffer>) =>
  ({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(labels.dataKey) })

const newDevice = async (): Promise<StoredDevice> => {
  const [lock, dataKey] = await Promise.all([
    crypto.subtle.generateKey(AES, false, ['wrapKey', 'unwrapKey']),
    crypto.subtle.generateKey(AES, true, ['encrypt', 'decrypt'])
  ])
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const data = await crypto.subtle.wrapKey('raw', dataKey, lock, wrapping(iv))
  return { device: crypto.randomUUID(), last: 0, lock, dataKey: { iv, data } }
}

const findDevice = (transaction: IDBTransaction): Promise<StoredDevice | undefined> =>
  requestResult(transaction.objectStore('device').get('this') as IDBRequest<StoredDevice | undefined>)

/**
 * This device's id and data key. The first time, it makes them.
 * @throws When there is data but no key to open it with, rather than start again over it.
 */
export const unlock = async (): Promise<Unlocked> => {
  let stored = await withStore('readonly', findDevice)
  if (!stored) {
    const made = await newDevice()
    stored = await withStore('readwrite', async transaction => {
      // Another tab may have been first
      const found = await findDevice(transaction)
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
  const { device, lock, dataKey: { iv, data } } = stored
  const key = await crypto.subtle.unwrapKey('raw', data, lock, wrapping(iv), AES, false, ['encrypt', 'decrypt'])
  return { device, key }
}
