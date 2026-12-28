import type { UUID } from '../../../../core/src/records/types'

const text = (value: string): Uint8Array<ArrayBuffer> => new TextEncoder().encode(value)

/** The key that a recovery key's secret makes, to lock an account's data key with and open it. */
export const recoveryLock = async (secret: Uint8Array<ArrayBuffer>): Promise<CryptoKey> => crypto.subtle.deriveKey(
  { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: text('workout-planner v1 wrap recovery') },
  await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveKey']),
  { name: 'AES-GCM', length: 256 }, false, ['wrapKey', 'unwrapKey'])

/** How it's used. The account is part of it, so one account's locked key doesn't open for another. Both are the format:
 * changing one locks people out. */
export const recoveryCipher = (iv: Uint8Array<ArrayBuffer>, account: UUID): AesGcmParams =>
  ({ name: 'AES-GCM', iv, additionalData: text(`workout-planner v1 data-key recovery ${account}`) })
