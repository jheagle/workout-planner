import { readDevice } from '../store/readDevice'
import { rewriteLog } from '../store/rewriteLog'
import { unlock } from '../store/unlock'
import { forgetStore } from '../store/userStore'
import { withStore } from '../store/withStore'
import { wrapDataKey } from '../store/wrapDataKey'
import { readRecoveryKey } from './readRecoveryKey'
import { recoveryCipher, recoveryLock } from './recoveryLock'
import type { KeyServer } from './types'

/** Each try fails only when another tab saved in between. */
const TRIES = 5

/**
 * Give this device the account's data key, with the recovery key. What was logged here before is kept: it's encrypted
 * again with that key, and goes to the other devices with the next sync. Other tabs have to load the page again.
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
  const opened = await crypto.subtle.unwrapKey(
    'raw', lock.data, await recoveryLock(secret), recoveryCipher(lock.iv, account),
    { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']).catch(() => null)
  if (!opened) return false

  for (let tries = 0; tries < TRIES; tries++) {
    const unlocked = await unlock()
    const device = await withStore('readonly', readDevice)
    if (!device) throw new Error('The data on this device was deleted')
    if (device.account === account) return true
    if (device.account) throw new Error('The data on this device belongs to another account')
    const dataKey = await wrapDataKey(opened, device.lock)
    if (await rewriteLog(unlocked, opened, { dataKey, account })) {
      // What this page has open can't save any more. The next one to need the data opens it with the new key
      forgetStore()
      return true
    }
  }
  throw new Error("Couldn't change the key: another tab keeps saving at the same time")
}
