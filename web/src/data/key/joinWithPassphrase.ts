import { stretchPassphrase } from './stretchPassphrase'
import { takeDataKey } from './takeDataKey'
import type { PassphraseServer } from './types'

/**
 * Give this device the account's data key, with the passphrase (takeDataKey says what happens to what's here).
 * @param text - The passphrase, as typed.
 * @param server - Where the locked key is kept.
 * @returns False when it's the wrong passphrase. Then nothing has changed.
 * @throws When the account has no passphrase, the data here belongs to another account, or it can't be stored.
 */
export const joinWithPassphrase = async (text: string, server: PassphraseServer): Promise<boolean> => {
  const { account, lock } = await server.find()
  if (!lock) throw new Error('This account has no passphrase')
  return takeDataKey(lock, await stretchPassphrase(text, lock), account, 'passphrase')
}
