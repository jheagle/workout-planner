import { relog } from '../../../../core/src/changes/relog'
import { requestResult } from '../entries/requestResult'
import { labels } from '../store/labels'
import { loadLog } from '../store/loadLog'
import { seal } from '../store/seal'
import { unlock } from '../store/unlock'
import { withStore } from '../store/withStore'
import type { StoredChange, StoredDevice, StoredSnapshot, Unlocked } from '../store/types'

/** Each try fails only when another tab saved in between. */
const TRIES = 5

const readDevice = (transaction: IDBTransaction): Promise<StoredDevice | undefined> =>
  requestResult(transaction.objectStore('device').get('this') as IDBRequest<StoredDevice | undefined>)

/**
 * Get this device's data ready for syncing. The server needs every change from the first, but old ones may be gone
 * (compact), so the data is written again as a new log, under a new device id. Does nothing the next time.
 * @returns The device's id and key from now on. A tab still using the old id has to load the page again.
 * @throws When it can't be stored. Then nothing has changed.
 */
export const startSync = async (unlocked: Unlocked): Promise<Unlocked> => {
  for (let tries = 0; tries < TRIES; tries++) {
    const before = await withStore('readonly', readDevice)
    // Another tab may have done it
    if (before?.sync) return unlock()
    const { state, snapshotVersion } = await loadLog(unlocked)
    const device = crypto.randomUUID()
    const changes = await Promise.all((await relog(state, device)).map(async (change): Promise<StoredChange> =>
      ({ device, number: change.number, ...await seal(unlocked.key, labels.change(change), change) })))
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
        requestResult(transaction.objectStore('device').put({ ...stored, device, last: changes.length, sync: { sent: 0, place: 0 } }, 'this'))
      ])
      return true
    })
    if (done) return { ...unlocked, device }
  }
  throw new Error("Couldn't turn on sync: another tab keeps saving at the same time")
}
