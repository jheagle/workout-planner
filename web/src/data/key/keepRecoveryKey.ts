import { requestResult } from '../entries/requestResult'
import { readDevice } from '../store/readDevice'
import { unlock } from '../store/unlock'
import { withStore } from '../store/withStore'
import { lockDataKey } from './lockDataKey'
import { readRecoveryKey } from './readRecoveryKey'
import type { KeyServer } from './types'

/**
 * Make this device's data key the account's, locked with a recovery key. Only when the user has saved that: it's the only
 * way to open the data on another device, and nobody can make it again.
 * @param text - A new recovery key (writeRecoveryKey).
 * @param server - Where the locked key is kept.
 * @throws {ServerRefusal} With status 409 when the account has a key already. That may be this one, when the answer got
 *   lost: joinAccount with the same recovery key goes on from there.
 */
export const keepRecoveryKey = async (text: string, server: KeyServer): Promise<void> => {
  const secret = await readRecoveryKey(text)
  if (!secret) throw new Error('Not a recovery key')
  // Makes this device's key when it has none yet
  await unlock()
  const [{ account }, device] = await Promise.all([server.find(), withStore('readonly', readDevice)])
  if (!device) throw new Error('The data on this device was deleted')
  if (device.account && device.account !== account) throw new Error('The data on this device belongs to another account')

  await server.keep(await lockDataKey(device, secret, account, 'recovery'))
  await withStore('readwrite', async transaction => {
    const stored = await readDevice(transaction)
    // The data may be deleted by now, or moved to a new log: then joinAccount goes on from there
    if (stored?.device === device.device) await requestResult(transaction.objectStore('device').put({ ...stored, account }, 'this'))
  })
}
