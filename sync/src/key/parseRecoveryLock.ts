import { readBytes } from '../http/readBytes.ts'
import { Refused } from '../http/Refused.ts'
import type { RecoveryLock } from './types.ts'

/** The data key's 32 bytes, and the 16 that AES-GCM adds. */
const LOCKED_KEY = 48

/**
 * The locked key in a request's body: `{ "iv", "data" }`, in base64.
 * @param body - The body, parsed.
 * @throws {Refused} When it isn't that.
 */
export const parseRecoveryLock = (body: unknown): RecoveryLock => {
  const sent = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>
  const [iv, data] = [readBytes(sent.iv), readBytes(sent.data)]
  if (iv?.length !== 12 || data?.length !== LOCKED_KEY) throw new Refused(400, 'Send the locked key: iv and data')
  return { iv, data }
}
