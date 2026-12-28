import { alphabet, CHECK_BYTES, SECRET_BYTES } from './alphabet'
import { cleanRecoveryKey } from './cleanRecoveryKey'
import { writeRecoveryKey } from './writeRecoveryKey'

const LENGTH = Math.ceil((SECRET_BYTES + CHECK_BYTES) * 8 / 5)

/**
 * The secret in a recovery key, typed or pasted (cleanRecoveryKey says what doesn't matter).
 * @returns The secret, or null when this isn't a recovery key or has a typo in it.
 */
export const readRecoveryKey = async (text: string): Promise<Uint8Array<ArrayBuffer> | null> => {
  const typed = cleanRecoveryKey(text)
  const values = Array.from(typed, character => alphabet.indexOf(character))
  if (values.length !== LENGTH || values.includes(-1)) return null
  const bits = values.map(value => value.toString(2).padStart(5, '0')).join('')
  const secret = Uint8Array.from({ length: SECRET_BYTES }, (_, index) => parseInt(bits.slice(index * 8, index * 8 + 8), 2))
  // Written again it must be the same: that covers the check and the bits that are left over
  return cleanRecoveryKey(await writeRecoveryKey(secret)) === typed ? secret : null
}
