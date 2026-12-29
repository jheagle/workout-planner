import { readRecoveryKey } from './readRecoveryKey'
import { takeDataKey } from './takeDataKey'
import type { KeyServer } from './types'

/**
 * Give this device the account's data key, with the recovery key (takeDataKey says what happens to what's here).
 * @param text - The recovery key, as typed.
 * @param server - Where the locked key is kept.
 * @returns False when it's the wrong recovery key, or has a typo. Then nothing has changed.
 * @throws When the account has no key yet, the data here belongs to another account, or it can't be stored.
 */
export const joinAccount = async (text: string, server: KeyServer): Promise<boolean> => {
  const secret = await readRecoveryKey(text)
  if (!secret) return false
  const { account, lock } = await server.find()
  if (!lock) throw new Error('This account has no key yet')
  return takeDataKey(lock, secret, account, 'recovery')
}
