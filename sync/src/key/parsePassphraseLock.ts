import { readBytes } from '../http/readBytes.ts'
import { Refused } from '../http/Refused.ts'
import { parseRecoveryLock } from './parseRecoveryLock.ts'
import type { PassphraseLock } from './types.ts'

/** What the stretching may cost, in KiB of memory and in passes: never less than OWASP's advice, nor more than a phone can do. */
const COST = { memory: [19_456, 262_144], passes: [2, 10] } as const

const isWithin = (value: unknown, [least, most]: readonly [number, number]): value is number =>
  Number.isInteger(value) && (value as number) >= least && (value as number) <= most

/**
 * The key locked with a passphrase, in a request's body: `{ "salt", "memory", "passes", "iv", "data" }`, bytes in base64.
 * @param body - The body, parsed.
 * @throws {Refused} When it isn't that.
 */
export const parsePassphraseLock = (body: unknown): PassphraseLock => {
  const lock = parseRecoveryLock(body)
  const { salt: sent, memory, passes } = body as Record<string, unknown>
  const salt = readBytes(sent)
  if (salt?.length !== 16 || !isWithin(memory, COST.memory) || !isWithin(passes, COST.passes)) {
    throw new Refused(400, 'Send how the passphrase was stretched: salt, memory and passes')
  }
  return { ...lock, salt, memory, passes }
}
