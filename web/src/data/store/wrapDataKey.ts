import { labels } from './labels'
import type { Sealed } from './types'

/** The data key locked with this device's own lock, to store here. The key has to be one that can be taken out. */
export const wrapDataKey = async (dataKey: CryptoKey, lock: CryptoKey): Promise<Sealed> => {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const data = await crypto.subtle.wrapKey('raw', dataKey, lock, { name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(labels.dataKey) })
  return { iv, data }
}
