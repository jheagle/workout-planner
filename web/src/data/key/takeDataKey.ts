import type { UUID } from '../../../../core/src/records/types'
import { lockOf } from '../store/lockOf'
import { readDevice } from '../store/readDevice'
import { rewriteLog } from '../store/rewriteLog'
import type { Sealed } from '../store/types'
import { unlock } from '../store/unlock'
import { forgetStore } from '../store/userStore'
import { withStore } from '../store/withStore'
import { wrapDataKey } from '../store/wrapDataKey'
import { accountCipher, accountLock } from './accountLock'
import type { LockKind } from './accountLock'

/** Each try fails only when another tab saved in between. */
const TRIES = 5

/**
 * Open an account's locked data key, and use it on this device from now on. What was logged here before is kept: it's
 * encrypted again with that key, and goes to the other devices with the next sync. Other tabs have to load the page again.
 * @param lock - The locked key.
 * @param secret - What it's locked with.
 * @returns False when the secret doesn't open it. Then nothing has changed.
 * @throws When the data here belongs to another account, or it can't be stored.
 */
export const takeDataKey = async (lock: Sealed, secret: Uint8Array<ArrayBuffer>, account: UUID, kind: LockKind): Promise<boolean> => {
  const opened = await crypto.subtle.unwrapKey(
    'raw', lock.data, await accountLock(secret, kind), accountCipher(lock.iv, account, kind),
    { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']).catch(() => null)
  if (!opened) return false

  for (let tries = 0; tries < TRIES; tries++) {
    const unlocked = await unlock()
    const device = await withStore('readonly', readDevice)
    if (!device) throw new Error('The data on this device was deleted')
    if (device.account === account) return true
    if (device.account) throw new Error('The data on this device belongs to another account')
    const dataKey = await wrapDataKey(opened, lockOf(device))
    if (await rewriteLog(unlocked, opened, { dataKey, account })) {
      // What this page has open can't save any more. The next one to need the data opens it with the new key
      forgetStore()
      return true
    }
  }
  throw new Error("Couldn't change the key: another tab keeps saving at the same time")
}
