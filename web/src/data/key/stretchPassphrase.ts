import { argon2idAsync } from '@noble/hashes/argon2.js'
import { cleanPassphrase } from './cleanPassphrase'
import { MOST } from './passphrase'
import type { Stretch } from './types'

/**
 * Make a secret from a passphrase, slowly on purpose: guessing it then takes as long for each try. The page stays usable
 * meanwhile. Some seconds on a slow phone.
 * @param text - The passphrase, as typed.
 * @param stretch - The salt and the cost. The same ones give the same secret.
 * @throws When the cost is more than a phone can do.
 */
export const stretchPassphrase = async (text: string, { salt, memory, passes }: Stretch): Promise<Uint8Array<ArrayBuffer>> => {
  if (memory > MOST.memory || passes > MOST.passes) throw new Error('This passphrase costs too much to check')
  return new Uint8Array(await argon2idAsync(cleanPassphrase(text), salt, { m: memory, t: passes, p: 1, dkLen: 32 }))
}
