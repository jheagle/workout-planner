import type { Sealed } from './types'

/**
 * Encrypt a value.
 * @param key - The AES-GCM key.
 * @param label - What it is and where it belongs. Not stored: unseal needs the same one, so a value moved elsewhere
 *   doesn't open.
 * @param value - Anything JSON can hold.
 */
export const seal = async (key: CryptoKey, label: string, value: unknown): Promise<Sealed> => {
  const encoder = new TextEncoder()
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const data = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: encoder.encode(label) },
    key,
    encoder.encode(JSON.stringify(value))
  )
  return { iv, data }
}
