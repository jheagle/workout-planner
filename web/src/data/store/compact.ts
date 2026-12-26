import { takeSnapshot } from '../../../../core/src/changes/takeSnapshot'
import { requestResult } from '../entries/requestResult'
import { labels } from './labels'
import { seal } from './seal'
import { withStore } from './withStore'
import type { LoadedLog } from './loadLog'
import type { StoredDevice, StoredSnapshot, Unlocked } from './types'

/**
 * Store a snapshot in place of the changes it covers, so the log stays quick to open. Changes another tab saved since
 * are kept, and so are this device's own that the server doesn't have yet. When another tab took a snapshot since, it
 * does nothing.
 * @param log - The log, just loaded.
 */
export const compact = async ({ device: own, key }: Unlocked, { state, snapshotVersion }: LoadedLog): Promise<void> => {
  const version = snapshotVersion + 1
  const snapshot: StoredSnapshot = { version, ...await seal(key, labels.snapshot({ version }), takeSnapshot(state)) }
  await withStore('readwrite', async transaction => {
    const snapshots = transaction.objectStore('snapshot')
    const current = await requestResult(snapshots.get('this') as IDBRequest<StoredSnapshot | undefined>)
    if ((current?.version ?? 0) !== snapshotVersion) return
    const changes = transaction.objectStore('changes')
    const stored = await requestResult(transaction.objectStore('device').get('this') as IDBRequest<StoredDevice | undefined>)
    const covered = (device: string, number: number): number => device === own && stored?.sync ? Math.min(number, stored.sync.sent) : number
    await Promise.all([
      requestResult(snapshots.put(snapshot, 'this')),
      ...[...state.heads].map(([device, { number }]) =>
        requestResult(changes.delete(IDBKeyRange.bound([device, 0], [device, covered(device, number)]))))
    ])
  })
}
