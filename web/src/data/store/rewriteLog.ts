import { relog } from '../../../../core/src/changes/relog'
import { requestResult } from '../entries/requestResult'
import { labels } from './labels'
import { loadLog } from './loadLog'
import { readDevice } from './readDevice'
import { seal } from './seal'
import { withStore } from './withStore'
import type { StoredChange, StoredDevice, StoredSnapshot, Unlocked } from './types'

/**
 * Write this device's data again as a new log, under a new device id. All of it is replaced at once, or nothing is.
 * @param unlocked - The device as it is now.
 * @param key - The key to encrypt the new log with: the same one, or another.
 * @param changed - What else to change of what the device keeps, for example its key.
 * @returns The device from now on. A tab still using the old one has to load the page again. Null when another tab
 *   saved something in between: nothing has changed, so try again.
 * @throws When it can't be read or stored. Then nothing has changed either.
 */
export const rewriteLog = async (unlocked: Unlocked, key: CryptoKey, changed: Partial<StoredDevice>): Promise<Unlocked | null> => {
  const { state, snapshotVersion } = await loadLog(unlocked)
  const device = crypto.randomUUID()
  const changes = await Promise.all((await relog(state, device)).map(async (change): Promise<StoredChange> =>
    ({ device, number: change.number, ...await seal(key, labels.change(change), change) })))
  const last = state.heads.get(unlocked.device)?.number ?? 0

  const done = await withStore('readwrite', async transaction => {
    const stored = await readDevice(transaction)
    const snapshot = await requestResult(transaction.objectStore('snapshot').get('this') as IDBRequest<StoredSnapshot | undefined>)
    if (stored?.device !== unlocked.device || stored.last !== last || (snapshot?.version ?? 0) !== snapshotVersion) return false
    const store = transaction.objectStore('changes')
    await Promise.all([
      requestResult(store.clear()),
      requestResult(transaction.objectStore('snapshot').clear()),
      ...changes.map(change => requestResult(store.add(change))),
      requestResult(transaction.objectStore('device').put({ ...stored, ...changed, device, last: changes.length }, 'this'))
    ])
    return true
  })
  return done ? { device, key } : null
}
