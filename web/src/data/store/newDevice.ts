import { wrapDataKey } from './wrapDataKey'
import type { StoredDevice } from './types'

/**
 * A device with no data yet, and a new key for it.
 * @param lock - What locks that key. Where to keep it is up to the caller.
 */
export const newDevice = async (lock: CryptoKey): Promise<Omit<StoredDevice, 'lock'>> => {
  const dataKey = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt'])
  return { device: crypto.randomUUID(), last: 0, dataKey: await wrapDataKey(dataKey, lock) }
}
