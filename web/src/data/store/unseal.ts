import type { Sealed } from './types'

/**
 * Decrypt what seal encrypted.
 * @param key - The key it was encrypted with.
 * @param label - The label it was encrypted with.
 * @param sealed - The encrypted value.
 * @throws When it was altered or moved, or the key is another one.
 */
export const unseal = async (key: CryptoKey, label: string, { iv, data }: Sealed): Promise<unknown> => {
  let plain: ArrayBuffer
  try {
    plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(label) }, key, data)
  } catch (cause) {
    throw new Error(`Couldn't unlock ${label}: it was altered, or belongs to another key`, { cause })
  }
  return JSON.parse(new TextDecoder().decode(plain))
}
