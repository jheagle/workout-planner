import { labels } from './labels'
import { lockOf } from './lockOf'
import type { StoredDevice } from './types'

/**
 * This device's data key.
 * @param canLeave - Whether the browser may give the key's bytes out. Only for locking it another way (../key).
 */
export const unwrapDataKey = async ({ dataKey: { iv, data }, ...device }: Pick<StoredDevice, 'lock' | 'dataKey'>, canLeave = false): Promise<CryptoKey> =>
  crypto.subtle.unwrapKey(
    'raw', data, lockOf(device), { name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(labels.dataKey) },
    { name: 'AES-GCM', length: 256 }, canLeave, ['encrypt', 'decrypt'])
