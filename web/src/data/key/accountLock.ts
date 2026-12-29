import type { UUID } from '../../../../core/src/records/types'

const text = (value: string): Uint8Array<ArrayBuffer> => new TextEncoder().encode(value)

/** What an account's data key can be locked with: the recovery key, a passkey, or a passphrase. These words are part of the format. */
export type LockKind = 'recovery' | 'passkey' | 'passphrase'

/** The key that such a secret makes (a passphrase's comes from stretchPassphrase), to lock an account's data key with and open it. */
export const accountLock = async (secret: Uint8Array<ArrayBuffer>, kind: LockKind): Promise<CryptoKey> => crypto.subtle.deriveKey(
  { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: text(`workout-planner v1 wrap ${kind}`) },
  await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveKey']),
  { name: 'AES-GCM', length: 256 }, false, ['wrapKey', 'unwrapKey'])

/** How it's used. The account is part of it, so one account's locked key doesn't open for another. Both are the format:
 * changing one locks people out. */
export const accountCipher = (iv: Uint8Array<ArrayBuffer>, account: UUID, kind: LockKind): AesGcmParams =>
  ({ name: 'AES-GCM', iv, additionalData: text(`workout-planner v1 data-key ${kind} ${account}`) })
