import { alphabet, CHECK_BYTES, SECRET_BYTES } from './alphabet'
import { writeRecoveryKey } from './writeRecoveryKey'

const LENGTH = Math.ceil((SECRET_BYTES + CHECK_BYTES) * 8 / 5)

const clean = (text: string): string =>
  text.toUpperCase().replace(/[\s\-\u2010-\u2015]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1')

/**
 * The secret in a recovery key, typed or pasted. Capitals, spaces and dashes don't matter, and an O counts as 0 and an I
 * or L as 1.
 * @returns The secret, or null when this isn't a recovery key or has a typo in it.
 */
export const readRecoveryKey = async (text: string): Promise<Uint8Array<ArrayBuffer> | null> => {
  const typed = clean(text)
  const values = Array.from(typed, character => alphabet.indexOf(character))
  if (values.length !== LENGTH || values.includes(-1)) return null
  const bits = values.map(value => value.toString(2).padStart(5, '0')).join('')
  const secret = Uint8Array.from({ length: SECRET_BYTES }, (_, index) => parseInt(bits.slice(index * 8, index * 8 + 8), 2))
  // Written again it must be the same: that covers the check and the bits that are left over
  return clean(await writeRecoveryKey(secret)) === typed ? secret : null
}
